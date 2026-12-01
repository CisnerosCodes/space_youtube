// loop.js: the loop beat. The last beat of a Short whose ending is "loop": the hook shot's picture comes
// back and runs into frame 0, so the cut back to the start is invisible. It draws beat 0's shot at the
// frame f - NF (frames before 0), and the hook's motion is continuous across the loop point by
// construction (frame NF - 1 is the hook's frame -1; frame 0 follows it).
// spec: { text_at: word (when the hook text lands again; default 14 frames before the end) }
E.SHOTS.loop = (spec, b) => {
  const { Ao, NF } = E;
  const hook = E.BEATS[0], sh = hook.shot;
  if (!sh || !sh.loopable) throw new Error(`engine: beat ${b.i} (${b.id}): the loop beat needs a hook that can loop (a photo hook, or a hero shot with "loop": true)`);
  const textF = Math.min(Ao(spec.text_at, NF - 14), NF - 8);
  sh.setLoop?.({ returnFrames: NF - b.T0, headFrom: textF - NF });
  const shift = (fn) => (fn ? (f, ...a) => fn(f - NF, ...a) : undefined);
  return {
    isLoop: true, textF,
    layout() {},
    draw: (g, f, o) => sh.draw(g, f - NF, o),
    dotIn: shift(sh.dotIn), dotOut: shift(sh.dotOut), dot: shift(sh.dot), focus: shift(sh.focus),
    credit: shift(sh.credit), subjects: shift(sh.subjects), anchors: shift(sh.anchors),
    enterIris: sh.enterIris, drawsIn: false,
    cues: () => [{ frame: textF, type: 'impact', note: 'the hook line lands again (loop)', gain_db: -3, pri: 58 }],
  };
};
