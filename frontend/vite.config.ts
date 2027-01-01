import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import KipuCargando from './src/components/ui/KipuCargando';
import { configureDevelopmentProxy } from './devProxy';

/** Dibuja el kipu dentro de index.html para que se vea antes de descargar la app. */
const kipuDeArranque = {
  name: 'kipu-de-arranque',
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string) {
      if (!html.includes('<div id="root"></div>')) return html;
      const css = readFileSync(new URL('./src/styles/movimiento.css', import.meta.url), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ');
      const kipu = renderToStaticMarkup(createElement(KipuCargando, { pantalla: true, arranque: true }));
      const inicio = `<style>${css}
body{margin:0;background:#fff;color:#2a1218;font-family:system-ui,sans-serif}.dark body{background:#1c0c11;color:#fbeee6}#root>.kipu-pantalla .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#tarda button{min-height:44px;padding:0 16px;font:inherit}</style>
<script>try{if(localStorage.theme==='dark')document.documentElement.classList.add('dark')}catch(e){}
setTimeout(function(){var k=document.querySelector('#root>[data-arranque]');if(k){k.insertAdjacentHTML('beforeend','<div id="tarda" class="kipu-tarda" role="status"><p>Está tardando más de lo normal</p><button type="button" onclick="location.reload()">Reintentar</button></div>')}},8000)</script>`;
      // Las hojas de estilo van después del kipu: en el head impedirían verlo hasta terminar de bajar.
      const hojas: string[] = [];
      return html
        .replace(/\s*<link rel="stylesheet"[^>]*>/g, (hoja) => (hojas.push(hoja), ''))
        .replace('</head>', () => `${inicio}</head>`)
        .replace('<div id="root"></div>', () => `<div id="root">${kipu.replace('<div', '<div data-arranque')}</div>${hojas.join('')}`);
    }
  }
};

/** Con otro colegio (src/colegio.ts) cambia la pestaña y quita la app instalable, que lleva el escudo actual. */
const nombreDelColegio = (env: Record<string, string>) => ({
  name: 'nombre-del-colegio',
  transformIndexHtml(html: string) {
    if (!env.VITE_COLEGIO_NOMBRE) return html;
    return html
      .replace(/<title>.*<\/title>/, () => `<title>${env.VITE_COLEGIO_NOMBRE}</title>`)
      .replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '')
      .replace('/assets/logo.png', () => env.VITE_COLEGIO_LOGO || '/assets/logo.png');
  }
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // La app llama a /api en su propio dominio; en Vercel, vercel.json dirige esas llamadas
  // al backend. VITE_API_BASE_URL ya no se usa (si sigue definida en Vercel, se ignora).
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3200';

  return {
    plugins: [react(), kipuDeArranque, nombreDelColegio(env)],
    // Las páginas se cargan de forma diferida: analizar todo src al arrancar evita que el servidor de
    // desarrollo descubra dependencias tarde y recargue la página en mitad del uso (o de las pruebas).
    optimizeDeps: { entries: ['index.html', 'src/**/*.{ts,tsx}'] },
    server: {
      // Precompila las páginas diferidas al arrancar: la primera visita no espera a compilarlas.
      warmup: { clientFiles: ['./src/main.tsx', './src/pages/**/*.tsx'] },
      host: '0.0.0.0',
      port: 5200,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          configure: configureDevelopmentProxy
        },
        '/uploads': {
          target: apiTarget,
          changeOrigin: true,
          configure: configureDevelopmentProxy
        }
      }
    }
  };
});
