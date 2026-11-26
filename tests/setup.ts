import '../src/tokens/tokens.css';

// Animations are disabled the same way a user's reduced-motion setting does it: through the motion
// tokens. This keeps axe from sampling colours halfway through a fade-in.
const style = document.createElement('style');
style.textContent = ':root{--msi-duration-fast:0.01ms;--msi-duration-base:0.01ms;--msi-duration-slow:0.01ms}';
document.head.append(style);
