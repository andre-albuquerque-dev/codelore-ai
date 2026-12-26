import type { Node } from '@babel/types';
import type { Fact, FactKind } from './model.ts';
import { importSource, type Declaration, type Import, type Module } from './scan/ast.ts';
import type { ScannedRepo } from './scan/index.ts';
import type { Place, Screen } from './scan/source.ts';

/** Kinds that tell what a screen does. The rest describes the repository, not the screen. */
const VISIBLE = new Set<FactKind>([
  'import',
  'mount',
  'call',
  'publish',
  'subscribe',
  'storage',
  'flag',
  'testid',
]);

/** What some code puts on the page, and the addresses it declares. What those addresses show is not part of it. */
export interface Part {
  facts: Fact[];
  screens: Screen[];
}

interface Walk {
  /** `deep` also goes into what each address shows. `names` only takes note of where the names lead. */
  mode: 'outline' | 'deep' | 'names';
  seen: Set<string>;
  /** Lines it went through, by file. */
  lines: Map<string, [from: number, to: number][]>;
  through: Set<Declaration>;
  /** Files that the browser asks for on their own. */
  loaded: Set<string>;
}

const newWalk = (mode: Walk['mode'], seen?: Set<string>): Walk => ({
  mode,
  seen: new Set(seen),
  lines: new Map(),
  through: new Set(),
  loaded: new Set(),
});

/** Follows the code of one repository by names, not by files: one function taken from a big file brings only it. */
export class Reach {
  private readonly scan: ScannedRepo;
  /** Statement that holds each address. */
  private readonly holders = new Map<Screen, { module: Module; name: string; declaration: Declaration }[]>();
  /** Code that belongs to some addresses only, by file. */
  private readonly held = new Map<string, Set<Declaration>>();
  /** Where the components of those addresses are. */
  private readonly shown: Set<string>;
  /** Layouts around all the addresses of a file: they belong to none of them. */
  private readonly common = new Set<Node[]>();
  private readonly pieces = new Map<Node, Declaration>();
  private readonly outlines = new Map<string, Part>();
  private readonly statics = new Map<string, string[]>();

  constructor(scan: ScannedRepo) {
    this.scan = scan;
    const routes = scan.screens.flatMap((screen) => screen.places);
    for (const together of Map.groupBy(routes, (place) => place.module).values())
      for (const layout of new Set(together.flatMap((place) => place.layouts)))
        if (together.every((place) => place.content === layout || place.layouts.includes(layout)))
          this.common.add(layout);
    for (const screen of scan.screens)
      this.holders.set(
        screen,
        screen.places.flatMap(({ module, line }) => {
          const found = line && [...module.declarations].find(([, d]) => d.from <= line && d.to >= line);
          return found ? [{ module, name: found[0], declaration: found[1] }] : [];
        }),
      );
    const names = newWalk('names');
    for (const place of [...routes, ...scan.mounts.values()]) {
      const { module } = place;
      const own = this.held.get(module.path) ?? new Set();
      this.held.set(module.path, own);
      for (const piece of this.piecesOf(place, true)) {
        own.add(piece);
        // An Angular module lists the components of its routes too, and from there they would seem to be on every page.
        for (const name of piece.names) if (/^[A-Z]/.test(name)) this.name(module, name, names);
      }
    }
    this.shown = names.seen;
  }

  /** What a file shows when something loads it, before any address is chosen. */
  outline(file: string): Part {
    let part = this.outlines.get(file);
    if (!part) this.outlines.set(file, (part = this.product(file) ?? this.partOf(file)));
    return part;
  }

  private partOf(file: string): Part {
    const walk = newWalk('outline', this.shown);
    this.load(file, walk);
    return this.part(walk);
  }

  /**
   * One file may hand over dozens of parts, as the ones of OpenMRS do, and each part goes to a different place of the
   * page. The product is what the file runs by itself and the parts that have addresses.
   */
  private product(file: string): Part | undefined {
    const module = this.scan.project.modules.get(file);
    if (!module) return undefined;
    const walk = newWalk('outline', this.shown);
    walk.loaded.add(file);
    this.run(module, walk);
    for (const name of module.exports.keys()) {
      const alone = newWalk('outline', this.shown);
      this.take(module, name, alone);
      if (this.screensIn(alone).length) this.take(module, name, walk);
    }
    return this.screensIn(walk).length ? this.part(walk) : undefined;
  }

  /** The same, starting from where the addresses are written. For when nobody knows which file starts the product. */
  aroundScreens(): Part {
    const walk = newWalk('outline', this.shown);
    for (const { module, name } of [...this.holders.values()].flat()) this.visit(module, name, walk);
    return this.part(walk);
  }

  /** What some places show and nothing else does. */
  at(places: Place[]): Part {
    const walk = newWalk('outline');
    for (const place of places)
      for (const piece of this.piecesOf(place)) {
        this.mark(place.module.path, piece, [], walk);
        this.follow(piece, place.module, walk);
      }
    return this.part(walk);
  }

  /** Everything a file may show, whatever the address. */
  everything(file: string): Fact[] {
    const walk = newWalk('deep');
    this.load(file, walk);
    return this.part(walk).facts;
  }

  /** Addresses written in the same place as this one. */
  together(screen: Screen): Screen[] {
    const own = new Set(this.holders.get(screen)!.map(({ declaration }) => declaration));
    return this.scan.screens.filter(
      (other) => other === screen || this.holders.get(other)!.some(({ declaration }) => own.has(declaration)),
    );
  }

  private piecesOf({ module, content, more, layouts }: Place, onlyHeld = false): Declaration[] {
    const lists = [...layouts.filter((layout) => !this.common.has(layout)), more];
    if (!onlyHeld || !this.common.has(content)) lists.push(content);
    return lists.flat().map((node) => {
      const piece = this.pieces.get(node) ?? this.scan.project.describe(node, module);
      this.pieces.set(node, piece);
      return piece;
    });
  }

  private part(walk: Walk): Part {
    const start = this.loadedWith(walk.loaded);
    const facts = this.scan.facts.filter((fact) => {
      if (!VISIBLE.has(fact.kind)) return false;
      const places = this.scan.places.get(fact.id) ?? [];
      return (
        places.some(([file, line]) =>
          walk.lines.get(file)?.some(([from, to]) => from <= line && to >= line),
        ) ||
        // What is imported at the top of a file comes with the file. If it does not come, the file does not run.
        (fact.kind === 'import' && !fact.data.lazy && places.some(([file]) => start.has(file)))
      );
    });
    return { facts, screens: this.screensIn(walk) };
  }

  private screensIn({ through }: Walk): Screen[] {
    return this.scan.screens.filter((screen) =>
      this.holders.get(screen)!.some(({ declaration }) => through.has(declaration)),
    );
  }

  /** Files that come together with these ones, because they are imported at the top. */
  private loadedWith(files: Set<string>): Set<string> {
    const { project } = this.scan;
    const found = new Set(files);
    // A set visits what is added while it is being read.
    for (const path of found) {
      let next = this.statics.get(path);
      if (!next) {
        next = (project.modules.get(path)?.ast.program.body ?? []).flatMap((statement) => {
          const source = importSource(statement);
          return (source && project.locate(source, path)) || [];
        });
        this.statics.set(path, next);
      }
      next.forEach((file) => found.add(file));
    }
    return found;
  }

  private load(file: string, walk: Walk) {
    walk.loaded.add(file);
    this.whole(file, walk);
  }

  private whole(path: string, walk: Walk) {
    const module = this.scan.project.modules.get(path);
    if (!module || walk.seen.has(path)) return;
    walk.seen.add(path);
    if (walk.mode === 'names') return;
    for (const name of module.declarations.keys()) this.visit(module, name, walk);
    for (const target of module.exports.values())
      if ('source' in target && !('type' in target)) this.enter(module, target, walk);
    // Templates of single-file components use imports that the script never mentions.
    if (/\.(vue|svelte)$/.test(path))
      for (const target of module.imports.values()) this.enter(module, target, walk);
  }

  private name(module: Module, name: string, walk: Walk) {
    const imported = module.imports.get(name);
    if (imported) this.enter(module, imported, walk);
    else this.visit(module, name, walk);
  }

  private visit(module: Module, name: string, walk: Walk) {
    const key = `${module.path}#${name}`;
    if (walk.seen.has(key)) return;
    walk.seen.add(key);
    const declaration = module.declarations.get(name);
    if (!declaration || walk.mode === 'names' || walk.through.has(declaration)) return;
    walk.through.add(declaration);
    const inner =
      walk.mode === 'deep'
        ? []
        : [...(this.held.get(module.path) ?? [])].filter(
            ({ from, to }) => from >= declaration.from && to <= declaration.to,
          );
    this.mark(module.path, declaration, inner, walk);
    this.follow(declaration, module, walk, inner);
  }

  /** Takes note of the lines of a piece of code, without the ones that belong to the addresses inside it. */
  private mark(path: string, piece: Declaration, inner: Declaration[], walk: Walk) {
    const lines = walk.lines.get(path) ?? [];
    let { from } = piece;
    for (const held of inner.toSorted((a, b) => a.from - b.from)) {
      if (held.from > from) lines.push([from, held.from - 1]);
      from = Math.max(from, held.to + 1);
    }
    if (from <= piece.to) lines.push([from, piece.to]);
    walk.lines.set(path, lines);
  }

  private follow(piece: Declaration, module: Module, walk: Walk, inner: Declaration[] = []) {
    for (const name of piece.names)
      if (!inner.some(({ names }) => names.has(name))) this.name(module, name, walk);
    for (const file of piece.lazyFiles)
      if (!inner.some(({ lazyFiles }) => lazyFiles.includes(file))) this.load(file, walk);
  }

  private enter(from: Module, target: Import, walk: Walk): void {
    const path = this.scan.project.locate(target.source, from.path);
    const key = path ? `${path}>${target.name}` : `${from.path}:${target.line}`;
    if (walk.seen.has(key)) return;
    walk.seen.add(key);
    if (!path) {
      // It leaves the repository. Another one may be on the other side, and this line is the door to it.
      walk.lines.set(from.path, [...(walk.lines.get(from.path) ?? []), [target.line, target.line]]);
      return;
    }
    const module = this.scan.project.modules.get(path);
    if (!module) return;
    this.run(module, walk);
    if (/\.(vue|svelte)$/.test(module.path) || target.name === '*') return this.whole(module.path, walk);
    this.take(module, target.name, walk);
  }

  /** What a file does as soon as it is loaded. */
  private run(module: Module, walk: Walk) {
    for (const name of module.declarations.keys())
      if (name.startsWith('effect ')) this.visit(module, name, walk);
  }

  /** One of the things that a file hands over. */
  private take(module: Module, name: string, walk: Walk) {
    const exported = module.exports.get(name);
    if (exported && 'source' in exported && !('type' in exported)) return this.enter(module, exported, walk);
    if (exported && 'type' in exported && exported.type === 'Identifier')
      this.name(module, exported.name, walk);
    this.visit(module, name, walk);
    if (!exported)
      for (const [key, star] of module.exports)
        if (key.startsWith('* ') && !('type' in star)) this.enter(module, { ...star, name }, walk);
  }
}
