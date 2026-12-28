import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Collector } from '../src/scan/collector.ts';
import { scanLanguages } from '../src/scan/languages.ts';
import type { FactKind } from '../src/model.ts';

function read(tree: Record<string, string>) {
  const files = new Map(Object.entries(tree));
  const facts = new Collector('r', files);
  const found = scanLanguages(files, facts, (path) => files.has(path));
  const names = (kind: FactKind) => facts.all(kind).map((fact) => fact.name);
  return { ...found, facts, names };
}

test('Spring: the address of the class, of the method, constants and lists', () => {
  const { names, facts } = read({
    'src/main/java/a/PlanController.java': `package a;
@RestController
@RequestMapping("/api/plans")
public class PlanController {
  private static final String ONE = "/{id}";
  // @GetMapping("/old")
  @GetMapping
  List<Plan> all() {}
  @ResponseStatus(HttpStatus.OK)
  @GetMapping(ONE)
  public Plan one(@PathVariable String id) {}
  @PostMapping(value = {"/a", "/b"}, produces = "text/plain")
  void both() {}
  @RequestMapping(path = "/c", method = RequestMethod.PUT)
  void put() {}
  @GetMapping(Other.UNKNOWN)
  void unknown() {}
}`,
  });
  assert.deepEqual(names('endpoint'), [
    'GET /api/plans',
    'GET /api/plans/:id',
    'POST /api/plans/a',
    'POST /api/plans/b',
    'PUT /api/plans/c',
  ]);
  assert.equal(facts.all('endpoint')[1]!.evidence[0]!.line, 10);
});

test('JVM calls: Feign, RestTemplate and WebClient ask, they do not serve', () => {
  const { names } = read({
    'src/A.java': `@FeignClient(name = "orders", path = "/orders")
interface Orders { @GetMapping("/{id}") Order one(@PathVariable String id); }
class B {
  void c() {
    rest.getForObject(base + "/plans/{id}", Plan.class, id);
    web.post().uri("/book").retrieve();
    rest.exchange("/devices/{id}", HttpMethod.DELETE, null, Void.class, id);
    map.get("not/a/call");
  }
}`,
    'src/Api.kt':
      'interface Api {\n  @GET("users/{id}")\n  suspend fun user(@Path("id") id: String): User\n}',
  });
  assert.deepEqual(names('endpoint'), []);
  assert.deepEqual(names('call').sort(), [
    'DELETE /devices/:id',
    'GET /orders/:id',
    'GET /plans/:id',
    'GET /users/:id',
    'POST /book',
  ]);
});

test('Spring project: port, variables, versions and how to run it', () => {
  const { names, facts, stack, name } = read({
    mvnw: '',
    'pom.xml': `<project>
<parent><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-parent</artifactId>
<version>3.4.1</version></parent>
<groupId>com.acme</groupId><artifactId>plans</artifactId>
<properties><java.version>21</java.version></properties>
<dependencies><dependency><groupId>com.acme</groupId><artifactId>money</artifactId><version>1.2</version></dependency></dependencies>
<build><plugins><plugin><artifactId>spring-boot-maven-plugin</artifactId></plugin></plugins></build>
</project>`,
    'src/main/resources/application.yml':
      'spring:\n  name: x\nserver:\n  port: ${PORT:8081}\ndb: ${DB_URL}\n',
    'src/main/java/A.java': 'class A { String key = System.getenv("API_KEY"); }',
    'src/test/java/ATest.java': 'class ATest {\n  @Test\n  void rejectsAnExpiredCard() {}\n}',
  });
  assert.equal(name, 'com.acme:plans');
  assert.deepEqual(stack, ['Spring Boot 3', 'Java']);
  assert.deepEqual(names('port'), ['8081']);
  assert.deepEqual(names('env').sort(), ['API_KEY', 'DB_URL', 'PORT']);
  assert.deepEqual(names('command'), ['./mvnw install', './mvnw spring-boot:run', './mvnw test']);
  assert.deepEqual(names('dependency'), ['com.acme:money']);
  assert.equal(facts.all('runtime')[0]!.data.version, '21');
  assert.deepEqual(facts.all('test')[0]!.data.cases, ['rejectsAnExpiredCard']);
});

test('FastAPI and Flask: a prefix may be in another file', () => {
  const { names } = read({
    'requirements.txt': 'fastapi[standard]==0.115\npytest\n',
    'app/main.py': `from fastapi import FastAPI
from app.routes import plans
from app.routes.users import router as users_router
app = FastAPI()
app.include_router(plans.router, prefix="/api")
app.include_router(users_router)
# @app.get("/old")
@app.get("/health")
def health(): ...
`,
    'app/routes/plans.py': `router = APIRouter(prefix="/plans")
@router.get("/{plan_id}")
def one(plan_id: int):
    return httpx.get(f"{BASE}/prices/{plan_id}")
@router.post(
    "/",
)
def new(): ...
`,
    'app/routes/users.py': 'router = APIRouter()\n@router.delete("/users/{id}")\ndef gone(): ...\n',
    'tests/test_plans.py': 'def test_unknown_plan(client):\n    client.get("/api/plans/9")\n',
  });
  assert.deepEqual(names('endpoint').sort(), [
    'DELETE /users/:id',
    'GET /api/plans/:plan_id',
    'GET /health',
    'POST /api/plans',
  ]);
  assert.deepEqual(names('call'), ['GET /prices/:plan_id']);
  assert.deepEqual(names('command'), [
    'pip install -r requirements.txt',
    'uvicorn app.main:app --reload',
    'pytest',
  ]);
});

test('Django: included addresses', () => {
  const { names } = read({
    'manage.py': 'execute_from_command_line(sys.argv)',
    'site/urls.py': `urlpatterns = [
  path("admin/", admin.site.urls),
  path("api/orders/", include("orders.urls")),
]`,
    'orders/urls.py': 'urlpatterns = [path("<int:pk>/", views.detail), path("", views.list)]',
  });
  assert.deepEqual(names('endpoint'), ['ALL /api/orders/:pk', 'ALL /api/orders']);
  assert.deepEqual(names('command'), ['python manage.py runserver', 'python manage.py test']);
});

test('Rails: the tree of routes', () => {
  const { names } = read({
    Gemfile: `ruby "3.3.0"\ngem "rails", "~> 7.1"\ngem "rspec-rails"\n`,
    'config/routes.rb': `Rails.application.routes.draw do
  namespace :api do
    resources :plans, only: [:index, :show]
    resources :bookings, except: %i[destroy] do
      member do
        post :confirm
      end
      get :pending, on: :collection
      resources :guests,
                only: [:create]
    end
    resource :profile, only: :show
    get "/status(/:part)", to: "status#show"
  end
  scope :v2, defaults: { format: :json } do
    resources :people, param: :slug, only: [:show]
  end
end`,
    'app/client.rb': 'HTTParty.get("#{BASE}/plans/#{plan.id}")\nENV.fetch("PLANS_URL")\n',
  });
  assert.deepEqual(names('endpoint'), [
    'GET /api/plans',
    'GET /api/plans/:id',
    'GET /api/bookings',
    'POST /api/bookings',
    'GET /api/bookings/:id',
    'PATCH /api/bookings/:id',
    'POST /api/bookings/:id/confirm',
    'GET /api/bookings/pending',
    'POST /api/bookings/:booking_id/guests',
    'GET /api/profile',
    'GET /api/status',
    'GET /v2/people/:slug',
  ]);
  assert.deepEqual(names('call'), ['GET /plans/:id']);
  assert.deepEqual(names('env'), ['PLANS_URL']);
  assert.deepEqual(names('command'), ['bundle install', 'bin/rails server', 'bundle exec rspec']);
});

test('ASP.NET: controllers, minimal APIs and the client', () => {
  const { names, stack } = read({
    'Plans/Plans.csproj':
      '<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>',
    'Plans/PlansController.cs': `[ApiController]
[Route("api/[controller]")]
public class PlansController : ControllerBase
{
    [HttpGet]
    public IActionResult All() => Ok();
    [HttpGet("{id:int}")]
    public async Task<IActionResult> One(int id) => Ok(await http.GetFromJsonAsync<Price>($"/prices/{id}"));
    [Authorize]
    [HttpPost("~/book")]
    public IActionResult Book() => Ok(cache.GetAsync("key"));
}`,
    'Plans/Program.cs': 'var g = app.MapGroup("/v2");\ng.MapDelete("/plans/{id}", (int id) => 1);\n',
  });
  assert.deepEqual(names('endpoint').sort(), [
    'DELETE /v2/plans/:id',
    'GET /api/Plans',
    'GET /api/Plans/:id',
    'POST /book',
  ]);
  assert.deepEqual(names('call'), ['GET /prices/:id']);
  assert.deepEqual(stack, ['C#', 'ASP.NET Core']);
});

test('Go: groups, the standard server and a function that receives a group', () => {
  const { names } = read({
    'go.mod': 'module acme.com/plans\n\ngo 1.23\n\nrequire github.com/gin-gonic/gin v1.10.0\n',
    'main.go': `package main
func main() {
	v1 := r.Group("/v1")
	v1.GET("/plans/:id", one)
	Register(v1.Group("/users"))
	http.HandleFunc("GET /health", ok)
	http.Get(base + "/prices")
	req, _ := http.NewRequest("PUT", fmt.Sprintf("%s/orders/%d", base, id), nil)
	os.Getenv("PLANS_URL")
	r.Run(":8090")
}`,
    'users.go': 'package main\nfunc Register(r *gin.RouterGroup) {\n\tr.POST("/login", login)\n}\n',
  });
  assert.deepEqual(names('endpoint'), ['GET /v1/plans/:id', 'GET /health', 'POST /v1/users/login']);
  assert.deepEqual(names('call'), ['GET /prices', 'PUT /orders/:value']);
  assert.deepEqual(names('port'), ['8090']);
  assert.deepEqual(names('command'), ['go mod download', 'go run .']);
});

test('Laravel: groups, resources and the client', () => {
  const { names } = read({
    'composer.json': '{\n  "require": {\n    "php": "^8.2",\n    "laravel/framework": "^11.0"\n  }\n}',
    artisan: '#!/usr/bin/env php',
    'routes/api.php': `<?php
Route::prefix('v1')->group(function () {
    Route::get('/plans/{plan}', [PlanController::class, 'show']);
});
Route::apiResource('orders', OrderController::class);
Http::withToken($t)->post(config('x') . '/book', []);
$key = env('PLANS_KEY');`,
  });
  assert.deepEqual(names('endpoint'), [
    'GET /api/v1/plans/:plan',
    'GET /api/orders',
    'POST /api/orders',
    'GET /api/orders/:id',
    'PUT /api/orders/:id',
    'DELETE /api/orders/:id',
  ]);
  assert.deepEqual(names('call'), ['POST /book']);
  assert.deepEqual(names('env'), ['PLANS_KEY']);
  assert.deepEqual(names('command'), ['composer install', 'php artisan serve', 'php artisan test']);
});

test('a Makefile and Docker Compose say how the repository runs', () => {
  const { facts, names } = read({
    Makefile: 'VERSION := 1\nrun: deps\n\t@go run ./cmd/api\ntest:\n\tgo test ./...\n',
    'compose.yml':
      'services:\n  db:\n    ports:\n      - "5432:5432"\n  api:\n    build: .\n    ports:\n      - "8080:80"\n',
  });
  assert.deepEqual(
    facts.all('command').map(({ name, data }) => [name, data.purpose, data.run]),
    [
      ['make run', 'dev', 'go run ./cmd/api'],
      ['make test', 'test', 'go test ./...'],
      ['docker compose up', 'other', 'docker compose up'],
    ],
  );
  assert.deepEqual(names('port'), ['8080']);
});
