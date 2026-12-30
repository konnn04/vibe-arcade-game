/** Bóng nghiêng của từng khẩu theo thứ tự GUNS, khung 24×18. */
export const GUNICON = ['M2 7h16v3h-5l-1 5H9l-1-4H2zM10 2h4v5h-4z', 'M0 6h24v2h-7l-1 5h-3l-1-4H6l-4 3H0z', 'M0 6h24v3H12l-3 2-6 3H0z', 'M0 8h24v1.500H14l-1 4h-3l-1-3H5l-3 3H0zM8 4h8v2H8z', 'M0 6h24v3h-6l-1 1a4 4 0 1 1-8 0l-1-1H4l-2 3H0z', 'M5 5h14v4h-8l-1 6H6z', 'M1 5h18l4-2v9l-4-2h-6l-1 4H9l-1-4H1z', 'M0 7h24v2H14l-1 5h-3l-1-4H6v1H1zM9 4h7v2H9z', 'M1 5h18v2h5v2h-5l-2 2h-4l-1 4H9l-1-4H5v4H2z', 'M0 6h24v3H14a4 4 0 1 1-7 1L3 12H0z', 'M2 5h22v3H11l-1 2H7l-2 5H1l2-7z']
/** Bom lửa và bom khói, khung 24×24. */
export const BOMBICON = [
  'M10 1.500h4v4.200l2.600 4.100c.6 1 .9 2 .9 3.200v7a2.500 2.500 0 0 1-2.500 2.500H9A2.500 2.500 0 0 1 6.500 20v-7c0-1.200.3-2.200.9-3.200L10 5.700zm2.200 9.200c-.2 1.900-2.900 3-2.900 5.600a2.700 2.700 0 0 0 5.400 0c0-2.300-2.200-3.100-2.500-5.600z',
  'M9 1.500h6V4h1.500A1.500 1.500 0 0 1 18 5.500V21a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 21V5.500A1.500 1.500 0 0 1 7.500 4H9zM9.700 17.500h4.900a2 2 0 0 0 .3-4 3 3 0 0 0-5.700-.6 2.300 2.300 0 0 0 .5 4.600z',
]
export const Bomb = ({ k }: { k: number }) => <svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d={BOMBICON[k]} /></svg>
