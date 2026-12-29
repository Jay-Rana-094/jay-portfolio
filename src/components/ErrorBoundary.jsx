import { Component } from 'react'

// Keeps a 3D failure (e.g. the drei Environment HDR failing to load from
// its CDN) from white-screening the page: the DOM content always renders,
// only the canvas (or just the Environment lighting) drops out.
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() {}
  render() {
    if (this.state.failed) return this.props.fallback ?? null
    return this.props.children
  }
}
