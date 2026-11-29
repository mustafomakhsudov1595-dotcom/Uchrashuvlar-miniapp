import { Component } from 'react';

export default class Boundary extends Component {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ padding: '80px 24px', textAlign: 'center', fontFamily: 'sans-serif', color: '#3b1710' }}>
        <h2>Nimadir noto'g'ri ketdi</h2>
        <p style={{ color: '#8f766c' }}>Ilovani qayta oching yoki sahifani yangilang.</p>
        <button onClick={() => location.reload()} style={{ padding: '12px 24px', borderRadius: 14, border: 0, background: '#e0312b', color: '#fff', fontWeight: 700 }}>Yangilash</button>
      </div>
    );
  }
}
