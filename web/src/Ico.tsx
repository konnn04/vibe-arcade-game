/** Biểu tượng có chuyển động cho nút bấm. Phần động gắn lớp m-…, nhịp và kiểu động nằm ở arcade.css. */
const P = {
  play: <path className="m-nudge s" d="M7 4.6v14.8a1.4 1.4 0 0 0 2.1 1.2l12-7.4a1.4 1.4 0 0 0 0-2.4l-12-7.4A1.4 1.4 0 0 0 7 4.6Z" />,
  start: <><path className="s" d="M3 20.5c0-3 4-4.5 9-4.5s9 1.5 9 4.500z" /><g className="m-stick"><path d="M12 17V9" /><circle className="s" cx="12" cy="6" r="3.8" /></g></>,
  again: <g className="m-spin"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5" /><path className="s" d="M20.8 2.600v6h-6z" /></g>,
  next: <><path className="m-go" d="m5 5 7 7-7 7" /><path className="m-go b" d="m12.5 5 7 7-7 7" /></>,
  menu: <><path d="M3 6h18M3 12h18M3 18h18" /><circle className="s m-knob" cx="8" cy="6" r="2.6" /><circle className="s m-knob b" cx="16" cy="12" r="2.6" /><circle className="s m-knob" cx="9" cy="18" r="2.6" /></>,
  swap: <><rect className="s m-pop" x="3" y="3" width="8" height="8" rx="2" /><rect className="s m-pop b" x="13" y="3" width="8" height="8" rx="2" /><rect className="s m-pop d" x="3" y="13" width="8" height="8" rx="2" /><rect className="s m-pop c" x="13" y="13" width="8" height="8" rx="2" /></>,
  help: <g className="m-wig"><path d="M7.5 8.500a4.5 4.5 0 1 1 6.6 4c-1.5.8-2.1 1.6-2.1 3" /><circle className="s" cx="12" cy="20" r="1" /></g>,
  exit: <><path d="M13 3.500H5v17h8" /><g className="m-go"><path d="M10 12h10" /><path d="m16 7.5 4.5 4.5-4.5 4.5" /></g></>,
  pad: <><rect className="s" x="1.5" y="7" width="21" height="11" rx="5.5" /><path className="k" d="M7.5 10v5M5 12.500h5" /><circle className="k s m-blink" cx="15" cy="14" r=".8" /><circle className="k s m-blink b" cx="18.2" cy="11.3" r=".8" /></>,
  offline: <><path d="M2.5 9.500a14 14 0 0 1 19 0M6.300 13.500a8.500 8.500 0 0 1 11.4 0" /><circle className="s" cx="12" cy="18" r="1.6" /><path d="m4 3 16 18" /></>,
  ok: <path className="m-draw" pathLength="1" d="m4 12.5 5.5 5.500L20.5 6" />,
}
export type IcoName = keyof typeof P
export const Ico = ({ n }: { n: IcoName }) => <svg className={'ic ic-' + n} viewBox="0 0 24 24" aria-hidden>{P[n]}</svg>
