; C0306RUN  8254 1Hz 定时流水灯 + KK1+ 中断切换左/右移方向。
; 接线提示：18.432 kHz 接 CLK0，OUT0 接 MIR7。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV AL, 80H
    MOV CS:LED_STATE, AL
    MOV BYTE PTR CS:MOVE_LEFT, 0
    MOV DX, 0642H
    OUT DX, AL

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[38H]
    MOV OLD_IRQ6_OFF, AX
    MOV AX, ES:[38H+2]
    MOV OLD_IRQ6_SEG, AX
    MOV WORD PTR ES:[38H], OFFSET HANDLE_IRQ6
    MOV WORD PTR ES:[38H+2], CS
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    CALL PROGRAM_SECOND_TIMER
    MOV AL, OLD_MASK
    ; 以旧掩码为基准，放通 IRQ6、IRQ7，保留系统原有中断位。
    AND AL, 03FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询键盘处理退出，硬件中断在后台响应。
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
    CLI
    ; 设置 8254：通道 0 改为方式 0，此控制字本身不装入新初值。
    MOV DX, 0606H
    MOV AL, 30H
    OUT DX, AL
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ6_OFF
    MOV ES:[38H], AX
    MOV AX, OLD_IRQ6_SEG
    MOV ES:[38H+2], AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ6:
    PUSH AX
    XOR BYTE PTR CS:MOVE_LEFT, 1
    ; 给主 8259 发送 EOI（66H），结束 IRQ6。
    MOV AL, 66H
    OUT 20H, AL
    POP AX
    IRET

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    PUSH DX
    ; 若初始化时已有挂起的定时请求，只清除标志并结束这次中断。
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  DO_STEP
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP IRQ7_EOI
DO_STEP:
    MOV AL, CS:LED_STATE
    CMP BYTE PTR CS:MOVE_LEFT, 0
    JNE SHIFT_L
    ROR AL, 1
    JMP OUT_LED
SHIFT_L:
    ROL AL, 1
OUT_LED:
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL
IRQ7_EOI:
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

LED_STATE DB 80H
MOVE_LEFT DB 0
SKIP_EDGE DB 0

; 子程序：配置 8254 定时器，按顺序写入计数初值的低、高字节。
PROGRAM_SECOND_TIMER PROC NEAR
    ; 设置 8254：通道 0 设为方式 2，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 18432
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    ; 读 8259 的请求寄存器，记录定时器初始化后已经挂起的请求。
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL
    RET
PROGRAM_SECOND_TIMER ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ6_OFF DW 0
OLD_IRQ6_SEG DW 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
