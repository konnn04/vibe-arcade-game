import type { GameManifest } from '@arcade/sdk'
import './en'
export default {
  contributors: ['Konnn04', 'ai:Claude'],
  id: 'brawl', title: 'Loạn Đả Mây', tagline: 'Nhặt đồ rơi từ trời, đánh văng nhau khỏi đảo', accent: '#2f6a8a', orientation: 'landscape', usesTilt: false, kind: 'action', tags: "đánh nhau trên không", pad: true, minPlayers: 1, maxPlayers: () => 8, maxSeats: () => 8, phoneView: () => false,
  howto: ['Ván ngắn, ai còn trụ cuối cùng là thắng', 'Bấm nút đánh là tự nhắm người gần nhất, giữ rồi kéo để tự ngắm', 'Nhảy hai lần, bám tường rồi nhảy, lướt để né và cứu mình', 'Nhặt thùng thả dù để lấy vũ khí, hết đạn thì ném luôn', 'Đánh trúng đạn đang bay tới là bật ngược lại', 'Càng ít máu càng văng xa'],
  teams: (o) => (o.mode === 'team' ? { n: 2, size: 4, even: true, both: true } : null),
  options: [
    { id: 'mode', label: 'Chế độ', scene: true, default: 'ffa', choices: [{ value: 'ffa', label: 'Mạnh ai nấy đánh' }, { value: 'team', label: 'Chia hai đội' }, { value: 'waves', label: 'Cùng chống 10 đợt' }] },
    { id: 'wins', label: 'Thắng khi được', default: '5', when: (o) => o.mode !== 'waves', choices: [{ value: '3', label: '3 ván' }, { value: '5', label: '5 ván' }, { value: '10', label: '10 ván' }] },
    { id: 'map', label: 'Bản đồ', scene: true, default: 'mix', choices: [{ value: 'mix', label: 'Đổi mỗi ván' }, { value: 'isle', label: 'Đảo bay' }, { value: 'twin', label: 'Hai bờ' }, { value: 'saw', label: 'Xưởng cưa' }, { value: 'press', label: 'Băng chuyền' }, { value: 'lake', label: 'Hồ băng' }, { value: 'berg', label: 'Tảng băng vỡ' }, { value: 'rise', label: 'Dung nham dâng' }, { value: 'meteor', label: 'Mưa sao băng' }, { value: 'jelly', label: 'Vườn thạch' }, { value: 'cake', label: 'Tháp bánh' }] },
    { id: 'level', label: 'Độ khó của máy', default: 'mid', choices: [{ value: 'easy', label: 'Dễ' }, { value: 'mid', label: 'Vừa' }, { value: 'hard', label: 'Khó' }] },
  ],
} satisfies GameManifest as GameManifest
