; C0406AVG  8254 4Hz 定时采样 ADC0809 并做 4 点滑动平均滤波，数码管显示十六进制与 X.XX V。
; 接线提示：ADJ 接 IN0，18.432 kHz 接 CLK0，OUT0 接 MIR7。

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255、安装 IRQ7 并启动 8254 4Hz 采样节拍。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY
    MOV BYTE PTR CS:TICK_FLAG, 0
    MOV RING_IDX, 0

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

    MOV DX, 0646H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0640H
    MOV AX, 4608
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

; 大模块：主循环。定时采样并做 4 点平均滤波，空隙持续刷新数码管。
MAIN_LOOP:
    CLI
    MOV AL, CS:TICK_FLAG
    MOV BYTE PTR CS:TICK_FLAG, 0
    STI
    OR  AL, AL
    JZ  DO_SHOW

    MOV DX, 0680H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 400
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX

    XOR BX, BX
    MOV BL, RING_IDX
    MOV RING_BUF[BX], AL
    INC BL
    AND BL, 03H
    MOV RING_IDX, BL

    ; 计算 4 点之和再右移 2 位得平均值。
    XOR AX, AX
    XOR BX, BX
    MOV BL, RING_BUF[0]
    ADD AX, BX
    MOV BL, RING_BUF[1]
    ADD AX, BX
    MOV BL, RING_BUF[2]
    ADD AX, BX
    MOV BL, RING_BUF[3]
    ADD AX, BX
    SHR AX, 1
    SHR AX, 1
    MOV VALUE, AL
    CALL UPDATE_BUFFER

DO_SHOW:
    CALL REFRESH_DISPLAY

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    CLI
    MOV DX, 0646H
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
    STI
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

; 子程序：更新左侧两位十六进制与右侧 X.XX 电压显示。
UPDATE_BUFFER PROC NEAR
    MOV AL, VALUE
    MOV AH, AL
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[0], AL
    MOV BL, AH
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[1], AL
    MOV BYTE PTR DISPLAY_BUF[2], 00H

    XOR AH, AH
    MOV AL, VALUE
    MOV CX, 500
    MUL CX
    MOV CX, 255
    DIV CX
    XOR DX, DX
    MOV CX, 100
    DIV CX
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    OR  AL, 80H
    MOV DISPLAY_BUF[3], AL
    MOV AX, DX
    MOV CL, 10
    DIV CL
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[4], AL
    MOV BL, AH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    RET
UPDATE_BUFFER ENDP

; 大模块：IRQ7 中断处理。仅置采样节拍标志。
HANDLE_IRQ7:
    PUSH AX
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  SET_F
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_AVG
SET_F:
    MOV BYTE PTR CS:TICK_FLAG, 1
EOI_AVG:
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

TICK_FLAG DB 0
SKIP_EDGE DB 0

; 子程序：依次刷新各位数码管，让缓冲区内容连续显示。
REFRESH_DISPLAY PROC NEAR
    XOR SI, SI
REFRESH_NEXT:
    MOV AL, DISPLAY_BUF[SI]
    MOV AH, DIGIT_MASKS[SI]
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  REFRESH_NEXT
    CALL BLANK_DISPLAY
    RET
REFRESH_DISPLAY ENDP

; 子程序：换位前先关显示，再送段码和位选，避免换位时串亮。
SHOW_DIGIT PROC NEAR
    MOV DX, 0602H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0600H
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, AH
    OUT DX, AL
    RET
SHOW_DIGIT ENDP

; 子程序：关闭所有位选，使数码管熄屏。
BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

; 子程序：消耗指定的循环次数，保持当前位稳定亮起。
HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
VALUE        DB 0
RING_IDX     DB 0
RING_BUF     DB 4 DUP(0)
DIGIT_MASKS   DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES     DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
              DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
DISPLAY_BUF   DB 6 DUP(0)
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
