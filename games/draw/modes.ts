/** Mười ba cách chơi: tên, luật hiện trên màn hình và thứ tự các chặng của trò chuyền tay. */
export type ModeId = 'chuyen' | 'mu' | 'toc' | 'banh' | 'them' | 'not' | 'phim' | 'trinho' | 'truyen' | 'kiettac' | 'chung' | 'doan' | 'gian'
export type Group = 'chain' | 'gallery' | 'shared' | 'guess' | 'spy'
/** write: viết câu; draw: vẽ theo chữ; describe: viết theo tranh; redraw: vẽ lại tranh; frame: khung hình kế; add: vẽ thêm; patch: vá chỗ khuyết; title: đặt tên; panel: viết tiếp rồi minh hoạ. */
export type Kind = 'write' | 'draw' | 'describe' | 'redraw' | 'frame' | 'add' | 'patch' | 'title' | 'panel'
export interface Mode { id: ModeId; name: string; desc: string; group: Group; min: number; rules: [string, string, string] }

export const MODES: Mode[] = [
  { id: 'chuyen', name: 'Chuyền Tay', group: 'chain', min: 4, desc: 'Viết, vẽ, đoán, vẽ lại: xem câu gốc méo tới đâu', rules: ['Ai cũng viết một câu rồi chuyền cho người kế', 'Vẽ câu bạn nhận được; người sau chỉ thấy tranh và viết lại', 'Cuối cùng TV mở từng cuốn sổ, thả tim bức hay nhất'] },
  { id: 'mu', name: 'Bịt Mắt Vẽ', group: 'chain', min: 4, desc: 'Vẽ mà không thấy mình đang vẽ gì', rules: ['Như Chuyền Tay, nhưng giấy không hiện nét', 'Chỉ có chấm nhỏ dưới ngón tay, nhớ chỗ mà vẽ', 'Muốn ngó thì đợi TV mở sổ'] },
  { id: 'toc', name: 'Vẽ Chạy Deadline', group: 'chain', min: 4, desc: 'Đồng hồ ngắn dần, càng về sau càng cuống', rules: ['Mỗi chặng lại ít giờ hơn chặng trước', 'Vẽ nguệch ngoạc cũng được, miễn kịp', 'Hết giờ là chuyền luôn, không chờ ai'] },
  { id: 'banh', name: 'Bánh Mì Kẹp', group: 'chain', min: 4, desc: 'Hai đầu là chữ, ở giữa toàn tranh chép của tranh', rules: ['Mở đầu bằng một câu, người kế vẽ câu đó', 'Các chặng giữa: nhìn tranh rồi vẽ lại, không có chữ nào', 'Người cuối viết xem đó là cái gì'] },
  { id: 'them', name: 'Thêm Mắm Dặm Muối', group: 'chain', min: 4, desc: 'Mỗi người vẽ thêm vào cùng một bức', rules: ['Người đầu vẽ theo gợi ý', 'Người sau thấy bức đó và vẽ thêm cho kịch tính', 'Người cuối đặt tên cho tác phẩm'] },
  { id: 'not', name: 'Vá Tranh', group: 'chain', min: 4, desc: 'Một mảng tranh bị mất, bạn vẽ bù vào', rules: ['Người đầu vẽ theo gợi ý', 'Tranh bị khoét một ô trắng, người sau vẽ bù', 'Khoét dần cho tới khi chẳng còn như xưa'] },
  { id: 'phim', name: 'Phim Hoạt Hoạ', group: 'chain', min: 3, desc: 'Mỗi người một khung hình, TV chiếu thành phim', rules: ['Người đầu vẽ khung đầu tiên theo đề', 'Bạn thấy khung trước mờ mờ, vẽ khung kế tiếp', 'TV chiếu vòng lặp, càng nhích ít phim càng mượt'] },
  { id: 'trinho', name: 'Chép Trí Nhớ', group: 'chain', min: 4, desc: 'Nhìn tranh vài giây rồi vẽ lại theo trí nhớ', rules: ['Người đầu vẽ theo gợi ý', 'Người sau chỉ được nhìn vài giây rồi tranh biến mất', 'Vẽ lại những gì còn nhớ'] },
  { id: 'truyen', name: 'Truyện Nối Đuôi', group: 'chain', min: 3, desc: 'Cả nhà viết và vẽ tiếp một cuốn truyện tranh', rules: ['Mỗi cuốn mở đầu bằng một câu', 'Bạn chỉ đọc câu ngay trước, viết câu tiếp và minh hoạ', 'Cuối cùng đọc cả cuốn truyện trên TV'] },
  { id: 'kiettac', name: 'Kiệt Tác Để Đời', group: 'gallery', min: 2, desc: 'Cùng một đề, thật nhiều giờ, rồi mở phòng tranh', rules: ['Ai cũng vẽ cùng một đề, cứ từ tốn mà tỉ mỉ', 'TV treo tranh giấu tên', 'Bầu bức ưng nhất, không được bầu cho mình'] },
  { id: 'chung', name: 'Bức Tường Chung', group: 'shared', min: 2, desc: 'Thay nhau vẽ vào một bức, rồi đua đặt tên', rules: ['Tới lượt thì vẽ tiếp vào bức đang có, trong ít giây', 'Cả nhà xem trực tiếp trên TV', 'Vẽ xong mỗi người đặt một cái tên, bầu tên hay nhất'] },
  { id: 'doan', name: 'Đoán Nhanh Tay', group: 'guess', min: 2, desc: 'Một người vẽ trên TV, cả nhà gõ đoán', rules: ['Người vẽ chọn một trong ba từ rồi vẽ, không được viết chữ', 'Gõ đoán trên điện thoại, không dấu cũng được', 'Đoán càng sớm càng nhiều điểm; chữ cái lộ dần'] },
  { id: 'gian', name: 'Hoạ Sĩ Giả', group: 'spy', min: 3, desc: 'Một người không biết từ mà vẫn phải vẽ như thật', rules: ['Mọi người biết từ, trừ đúng một hoạ sĩ giả', 'Mỗi lượt chỉ được một nét, đi hai vòng', 'Bầu kẻ giả mạo; bị lộ vẫn còn cơ hội đoán từ'] },
]
export const modeOf = (id: string) => MODES.find((m) => m.id === id) ?? MODES[0]

/** Số chặng của một cuốn. Từ 4 ghế trở lên không ai nhận lại cuốn của mình; ít người thì quay vòng cho đủ dài. */
export function chainLength(mode: ModeId, seats: number, len: string) {
  const film = mode === 'phim'
  if (seats < 4) return len === 'short' ? (film ? 4 : 3) : len === 'long' ? (film ? 8 : 6) : film ? 6 : 4
  return len === 'short' ? 4 : len === 'long' ? seats : Math.min(seats, 6)
}
export function chainPlan(mode: ModeId, L: number): Kind[] {
  return Array.from({ length: L }, (_, s): Kind => {
    const last = s === L - 1
    if (mode === 'banh') return !s ? 'write' : s === 1 ? 'draw' : last ? 'describe' : 'redraw'
    if (mode === 'them') return !s ? 'draw' : last ? 'title' : 'add'
    if (mode === 'not') return !s ? 'draw' : 'patch'
    if (mode === 'phim') return 'frame'
    if (mode === 'trinho') return !s ? 'draw' : 'redraw'
    if (mode === 'truyen') return !s ? 'write' : 'panel'
    return !s ? 'write' : s % 2 ? 'draw' : 'describe'
  })
}
export const TEXT_KINDS: Kind[] = ['write', 'describe', 'title']
/** Giây cho mỗi loại chặng ở nhịp vừa. */
export const SECONDS: Record<Kind, number> = { write: 50, draw: 90, describe: 45, redraw: 70, frame: 70, add: 50, patch: 50, title: 35, panel: 110 }
export const PACE: Record<string, number> = { fast: 0.65, mid: 1, slow: 1.6 }
export const EMOJI = ['😂', '😮', '😍', '👏', '🤔', '💀']
export const MAX_TEXT = 90, MAX_GUESS = 30, MAX_WORD = 24, MAX_WORDS = 40
