/** Hội Chợ Tết: vòng nhào lộn, pháo đại, đu quay, băng chuyền, múa lân, sân băng. */
import { bumper, cannon, cut, D, gate, link, loop, P, post, R, slide, spin, walker, Z, RIGHT, type HoleDef } from './kit'

export const FAIR: HoleDef[] = [
  {
    name: 'Cổng Chào Năm Mới', par: 2, tee: [0, 0], cup: [0, 12],
    f: [P(4.4, [0, -0.3], [0, 12.5])],
    o: [bumper(-1.2, 4, 0.4, 'drum'), bumper(1.2, 4, 0.4, 'drum'), bumper(0, 6.4, 0.45, 'drum'), bumper(-1.5, 8.6, 0.4, 'drum'), bumper(1.5, 8.6, 0.4, 'drum'), post(0, 10.6, 0.25, 'lantern')],
    stars: [[-1.7, 6.4], [1.7, 10.4]],
  },
  {
    name: 'Vòng Nhào Lộn', par: 3, tee: [0, 0], cup: [0, 14],
    // Đánh mạnh chui thẳng vòng; yếu tay thì đi lối bên
    f: [P(2.4, [0, -0.3], [0, 5.3]), P(2.4, [0, 6.1], [0, 15]), P(1.2, [0, 5], [0, 6.4]), P(1.5, [-0.8, 3], [-3.4, 4.5], [-3.4, 10], [-0.8, 11.5])],
    o: [loop(0, 5.6, 0, 1, 5.4), post(-0.95, 5.5, 0.2), post(0.95, 5.5, 0.2)],
    stars: [[-3.4, 7], [0, 9]],
  },
  {
    name: 'Pháo Đại Tết', par: 3, tee: [0, 0], cup: [0, 15.5],
    // Chui vào nòng pháo, canh nhịp nòng quét để bay sang đài
    f: [R(0, 2.5, 5, 6), D(0, 14.5, 3, 0.6), P(1.6, [2, 3], [5.5, 6], [5.5, 11, 0.6], [2, 14, 0.6])],
    o: [cannon(-1, 4.6, -0.2, 13, 0.16, 3, 1.2), post(-1.4, 16, 0.3, 'lantern'), post(1.4, 16, 0.3, 'lantern')],
    stars: [[-0.6, 9], [5.5, 9]],
  },
  {
    name: 'Đu Quay', par: 3, tee: [0, 0], cup: [0, 13],
    f: [P(2.4, [0, -0.3], [0, 4]), D(0, 7.5, 4.2), P(2.4, [0, 11], [0, 13.8]), cut(D(0, 7.5, 0.8))],
    o: [spin(0, 7.5, 3.9, 3, 0.9, 'ride'), post(0, 7.5, 0.8, 'hub')],
    stars: [[-3, 7.5], [3, 7.5]],
  },
  {
    name: 'Băng Chuyền Kẹo Mứt', par: 3, tee: [0, 0], cup: [0, 13],
    // Ba dải băng chạy ngược chiều nhau
    f: [R(0, 6.5, 6, 15)],
    z: [Z('flow', R(0, 4, 6, 1.6), 1.6, 0), Z('flow', R(0, 7, 6, 1.6), -1.8, 0), Z('flow', R(0, 10, 6, 1.6), 1.4, 0)],
    o: [post(-1.5, 5.5, 0.3, 'candy'), post(1.5, 8.5, 0.3, 'candy'), post(-1.2, 11.6, 0.3, 'candy'), post(1.2, 11.6, 0.3, 'candy'), bumper(0, 2.8, 0.3, 'candy')],
    stars: [[-2, 7], [2, 4]],
  },
  {
    name: 'Múa Lân', par: 3, tee: [0, 0], cup: [0, 10.5],
    f: [P(2.6, [0, -0.3], [0, 6]), D(0, 10.5, 4.4)],
    o: [walker('lion', 2, 0.6, [[-2.2, 10.5], [0, 12.7], [2.2, 10.5], [0, 8.3]]), walker('lion', 2, 0.6, [[-2.2, 10.5], [0, 12.7], [2.2, 10.5], [0, 8.3]], 0.5), bumper(-3, 8, 0.4, 'drum'), bumper(3, 8, 0.4, 'drum')],
    stars: [[-3.4, 11.5], [3.4, 11.5]],
  },
  {
    name: 'Sân Băng Đá Bào', par: 3, tee: [0, 0], cup: [3.5, 12],
    // Trơn tuột: nhẹ tay, mượn cột mà bẻ hướng
    f: [P(2.4, [0, -0.3], [0, 3]), R(0, 8, 10, 10), cut(D(0, 8, 1.6))],
    z: [Z('ice', R(0, 8, 9, 8.4))],
    o: [post(-2.8, 6, 0.4, 'ice'), post(2.8, 6, 0.4, 'ice'), post(-2.8, 11, 0.4, 'ice'), bumper(1.6, 11, 0.45, 'ice')],
    stars: [[-3.5, 9], [3.5, 8]],
  },
  {
    name: 'Phố Lồng Đèn', par: 3, tee: [0, 0], cup: [0, 15],
    f: [P(3.2, [0, -0.3], [0, 16])],
    o: [slide(-1, 4, 1, 4, 1.2, RIGHT, 2.8, 'lantern'), gate(-1.6, 7, 0, 7, 4, 0.5), gate(0, 7, 1.6, 7, 4, 0.5, 0.5), slide(-1, 10, 1, 10, 1.2, RIGHT, 2.4, 'lantern', 0.5), spin(0, 12.6, 1, 2, 2, 'lantern')],
    stars: [[-1, 8.5], [1, 11]],
  },
  {
    name: 'Đêm Giao Thừa', par: 4, tee: [0, 0], cup: [6, 17],
    // Vòng lộn, pháo, rồi đĩa xoay trước lỗ
    f: [P(2.4, [0, -0.3], [0, 4.3]), P(2.4, [0, 5.1], [0, 9]), P(1.2, [0, 4], [0, 5.4]), D(0, 10, 2.4), D(6, 16, 3.4, 0.5), P(1.5, [1.8, 10], [6, 10], [6, 13, 0.5])],
    o: [loop(0, 4.6, 0, 0.9, 5), cannon(0, 10.8, 5, 15.2, 0.2, 2.6, 1), spin(6, 17, 1.5, 3, 1.4, 'ride'), bumper(-1.4, 9.4, 0.35, 'drum'), link(0, 4.3, 0, 5.2)],
    stars: [[6, 11.5], [5, 14.5]],
  },
]
