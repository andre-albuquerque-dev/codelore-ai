import { Component, type ReactNode } from 'react';
import { Notice } from '@aurora/ui';

interface Props {
  message: string;
  children: ReactNode;
}

export class RemoteBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <Notice>{this.props.message}</Notice>;
    return this.props.children;
  }
}
