; C0601BLN  拨码 K1:K0 切换 4 种 8254 定时 LED 花样（左移/右移/奇偶交替/全闪），Esc 退出。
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
    MOV BYTE PTR CS:RUN_PAT, 01H
    MOV BYTE PTR CS:TOG_BIT, 0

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

; 大模块：主循环。查询 Esc 退出，花样推进由 IRQ7 定时中断完成。
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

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

; 大模块：IRQ7 中断处理。读取 K1:K0 选择花样并更新 LED。
HANDLE_IRQ7:
    PUSH AX
    PUSH DX
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  DO_PAT
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_PAT
DO_PAT:
    XOR BYTE PTR CS:TOG_BIT, 1
    MOV DX, 0640H
    IN  AL, DX
    AND AL, 03H
    CMP AL, 0
    JE  PAT_LEFT
    CMP AL, 1
    JE  PAT_RIGHT
    CMP AL, 2
    JE  PAT_ALT
    ; 模式 11：全亮全灭闪烁。
    MOV AL, 00H
    CMP BYTE PTR CS:TOG_BIT, 0
    JE  SEND_PAT
    MOV AL, 0FFH
    JMP SEND_PAT
PAT_ALT:
    ; 模式 10：55H 与 AAH 交替。
    MOV AL, 55H
    CMP BYTE PTR CS:TOG_BIT, 0
    JE  SEND_PAT
    MOV AL, 0AAH
    JMP SEND_PAT
PAT_LEFT:
    MOV AL, CS:RUN_PAT
    ROL AL, 1
    MOV CS:RUN_PAT, AL
    JMP SEND_PAT
PAT_RIGHT:
    MOV AL, CS:RUN_PAT
    ROR AL, 1
    MOV CS:RUN_PAT, AL
SEND_PAT:
    MOV DX, 0642H
    OUT DX, AL
EOI_PAT:
    MOV AL, 67H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

RUN_PAT   DB 01H
TOG_BIT   DB 0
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
