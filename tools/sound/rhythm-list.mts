/** [mã tệp, tên bài, tác giả, hai màu, độ khó 1..5, bỏ mấy đoạn 4 ô nhịp đầu, giây của phách đầu nếu biết chắc]. Tất cả CC0, trang nguồn ở games/dance/audio/CREDITS.md. */
export const SONGS: [id: string, name: string, by: string, color: [string, string], hard: number, skip?: number, first?: number][] = [
  ['darbuka', 'Darbuka Delight', 'Adiutorium', ['#ffb03a', '#ff5a7a'], 2, 1],
  ['swing', 'Electro Swing', 'G_P', ['#ffd23f', '#a45ae8'], 3],
  ['trance', 'Trance Battle', 'MintoDog', ['#5ad0ff', '#ff4fd0'], 3, 0, 0.0095],
  ['field', 'Dance Field', 'Centurion_of_war', ['#8be04a', '#3fc8ff'], 3],
  ['fever', 'Fever Stadium', 'MintoDog', ['#ff5a4a', '#ffd23f'], 4, 0, 0.0095],
  ['joyfully', 'Joyfully', 'MintoDog', ['#ff8ac4', '#7be05a'], 4, 7, 0.0095],
  ['santa', 'Super Santa Claus', 'MintoDog', ['#e8402e', '#4ad07a'], 5, 0, 0.0095],
  ['bow', 'Bow For Me', 'tricksntraps', ['#c05aff', '#ffc12e'], 3],
  ['lab', 'The Lab', 'tricksntraps', ['#7dff5a', '#3f8aff'], 3],
  ['temple', 'Flying Temple', 'tricksntraps', ['#ffb01e', '#2fd6c4'], 3],
  ['glory', 'Glory Days', 'tricksntraps', ['#ffd23f', '#e8402e'], 4],
  ['utopia', 'Lost Utopia', 'tricksntraps', ['#5af0c8', '#a45ae8'], 4],
]
