import { build } from 'esbuild';

const modules = {
  'vendor-motion': `
    export { gsap } from 'gsap';
    export { ScrollTrigger } from 'gsap/ScrollTrigger';
    export { default as Lenis } from 'lenis';
    export { default as SplitType } from 'split-type';
  `,
  'vendor-three': `
    export {
      WebGLRenderer, Scene, PerspectiveCamera, Group, TorusKnotGeometry, LineSegments,
      LineBasicMaterial, WireframeGeometry, IcosahedronGeometry, BufferGeometry,
      Float32BufferAttribute, PointsMaterial, Points, MathUtils,
      Mesh, ShaderMaterial, Vector3, AdditiveBlending, DoubleSide,
    } from 'three';
  `,
  'vendor-icons': `
    import { createIcons, ArrowDown, ArrowUp, Blocks, Box, CodeXml, Download, Figma, Github,
      Linkedin, Mail, Menu, MoveUpRight, Orbit, PanelsTopLeft, Send, Smartphone } from 'lucide';
    export function hydrateIcons() {
      createIcons({
        icons: { ArrowDown, ArrowUp, Blocks, Box, CodeXml, Download, Figma, Github,
          Linkedin, Mail, Menu, MoveUpRight, Orbit, PanelsTopLeft, Send, Smartphone },
        attrs: { 'aria-hidden': 'true' },
      });
    }
  `,
};

await Promise.all(Object.entries(modules).map(([name, contents]) => build({
  stdin: { contents, resolveDir: process.cwd(), sourcefile: name + '.js' },
  outfile: 'dist/assets/' + name + '.js',
  bundle: true,
  format: 'esm',
  minify: true,
  legalComments: 'linked',
  target: 'es2022',
})));
