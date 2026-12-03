; C0106DIR  8254 0.5 秒定时流水灯，K0 控启停、K1 控左右移方向，Esc 退出。
; 接线提示：18.432 kHz 接 CLK0，OUT0 接 MIR7。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255、安装 IRQ7 并启动 8254 0.5 秒节拍。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV AL, 01H
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS

    ; 设置 8254：通道 0 设为方式 2，初值 9216 产生 0.5 秒（2Hz）节拍。
    MOV DX, 0606H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 9216
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL

    MOV AL, OLD_MASK
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询键盘处理 Esc 退出，移灯由 IRQ7 中断推进。
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出清理：关中断后恢复原掩码与向量，并熄灭 LED。
    CLI
    MOV DX, 0606H
    MOV AL, 30H
    OUT DX, AL
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    MOV DX, 0642H
    XOR AL, AL
    OUT DX, AL
    STI
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ7 中断处理。读取 K0 决定是否移灯，读取 K1 选择左右移方向。
HANDLE_IRQ7:
    PUSH AX
    PUSH DX
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  DO_STEP
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_DIR
DO_STEP:
    MOV DX, 0640H
    IN  AL, DX
    TEST AL, 01H
    JZ  EOI_DIR
    MOV AH, AL
    MOV AL, CS:LED_STATE
    TEST AH, 02H
    JNZ MOVE_RIGHT
    ROL AL, 1
    JMP SAVE_LED
MOVE_RIGHT:
    ROR AL, 1
SAVE_LED:
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL
EOI_DIR:
    MOV AL, 67H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

LED_STATE DB 01H
SKIP_EDGE DB 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
