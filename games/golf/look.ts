// Tay cầm và hình 3D cùng máy đọc hướng ngắm ngay, không chờ gói hình từ TV.
interface Look { a: number; p: number; zoom: number; over: boolean; key: string; can: boolean }
export const padLook = new Map<string, Look>()
