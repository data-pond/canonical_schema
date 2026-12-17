import '@fontsource/lora/400.css';
import '@fontsource/lora/400-italic.css';
import '@fontsource/lora/600.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/noto-serif-thai/400.css';
import '@fontsource/noto-serif-thai/600.css';
import './styles/tokens.css';
import './styles/explorer.css';
import './styles/welcome.css';

import { render } from 'solid-js/web';
import { App } from './App';
import { registerSkosServiceWorker } from './lib/arweaveSource';

void registerSkosServiceWorker();

const root = document.getElementById('root');
if (root) {
  render(() => <App />, root);
}
