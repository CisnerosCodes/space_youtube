// tools.js: the cat's built-in tools. Each is line art in a 100 x 100 box, drawn pointing up (the working
// end at the top), in the house stroke style: ink fill and a paper stroke by default, amber for the working
// end. `grip` is the point that sits in his paw, `tip` the working end (aimed at the target of a "use"),
// `size` the on-screen length of the 100-unit box in pixels at cat scale 0.34, `angle` an extra rotation.
// Custom tools (the shot list's "tools", or pipeline/engine/tools_library/<name>.json) use the same format.
const CAT_TOOLS = {
  pointer: { size: 190, grip: [50, 84], tip: [50, 4],
    svg: '<line x1="50" y1="96" x2="50" y2="10" stroke-width="7"/><circle cx="50" cy="7" r="6" fill="amber" stroke="amber"/>' },
  magnifier: { size: 180, grip: [50, 86], tip: [50, 28],
    svg: '<line x1="50" y1="96" x2="50" y2="52" stroke-width="9"/><circle cx="50" cy="28" r="23" fill="none" stroke="amber" stroke-width="7"/><path d="M37 21 A16 16 0 0 1 50 12" fill="none" stroke-width="3"/>' },
  wrench: { size: 150, grip: [50, 84], tip: [50, 14],
    svg: '<path d="M44 96 L44 38 L33 27 L33 8 L44 8 L44 21 L56 21 L56 8 L67 8 L67 27 L56 38 L56 96 Z"/>' },
  clipboard: { size: 150, grip: [50, 82], tip: [50, 40],
    svg: '<rect x="25" y="14" width="50" height="68"/><rect x="39" y="7" width="22" height="13" fill="amber" stroke="amber"/><path d="M34 36 H66 M34 48 H66 M34 60 H54" fill="none" stroke-width="3"/>' },
  telescope: { size: 180, grip: [50, 72], tip: [50, 4],
    svg: '<path d="M43 94 L57 94 L59 58 L41 58 Z"/><path d="M38 58 L62 58 L65 28 L35 28 Z"/><path d="M31 28 L69 28 L71 6 L29 6 Z" stroke="amber"/>' },
  flashlight: { size: 140, grip: [50, 74], tip: [50, 14],
    svg: '<rect x="42" y="40" width="16" height="54"/><path d="M36 40 L64 40 L71 18 L29 18 Z"/><line x1="29" y1="15" x2="71" y2="15" stroke="amber" stroke-width="6"/>' },
  ruler: { size: 190, grip: [50, 84], tip: [50, 4],
    svg: '<rect x="41" y="4" width="18" height="92"/><path d="M41 16 H50 M41 28 H54 M41 40 H50 M41 52 H54 M41 64 H50 M41 76 H54" fill="none" stroke-width="3"/>' },
  thermometer: { size: 160, grip: [50, 60], tip: [50, 8],
    svg: '<rect x="43" y="6" width="14" height="68" rx="7"/><circle cx="50" cy="82" r="13" fill="amber" stroke="paper"/><line x1="50" y1="74" x2="50" y2="34" stroke="amber" stroke-width="5"/>' },
  marker: { size: 130, grip: [50, 80], tip: [50, 6],
    svg: '<rect x="42" y="30" width="16" height="64"/><path d="M42 30 L50 6 L58 30 Z" fill="amber" stroke="amber"/>' },
};
