package main

import "syscall"

func init() {
	// Mỗi ping đặt lại bộ đếm chờ ngủ và tắt màn hình. Không dùng
	// ES_CONTINUOUS để Windows tự đếm lại khi ẩn tab hoặc mất kết nối.
	state := syscall.NewLazyDLL("kernel32.dll").NewProc("SetThreadExecutionState")
	const systemRequired, displayRequired = 1, 2
	wakeDisplay = func() { state.Call(systemRequired | displayRequired) }
}
