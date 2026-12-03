; C0708SRL  PC 控制台输入 0..F 经 8251 回环在六位数码管左移滚动显示，空格清屏，Esc 退出。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8254、8251 与 8255 数码管扫描。
START:
    MOV AX, DGROUP
    MOV DS, AX

    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV DX, 0602H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0686H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

; 大模块：主循环。持续动态刷新数码管，同时非阻塞收发 8251 串口字符。
MAIN_LOOP:
    CALL REFRESH_DISPLAY

    MOV AH, 01H
    INT 16H
    JZ  CHECK_RX
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  QUIT
    MOV BL, AL
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL

CHECK_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  MAIN_LOOP
    MOV DX, 0600H
    IN  AL, DX
    CMP AL, 20H
    JNE PARSE_HEX
    XOR AX, AX
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV WORD PTR DISPLAY_BUF[4], AX
    JMP MAIN_LOOP

PARSE_HEX:
    CALL ASCII_TO_HEX
    JC  MAIN_LOOP
    XOR BX, BX
    MOV BL, AL
    MOV CL, SEG_CODES[BX]
    MOV AX, WORD PTR DISPLAY_BUF[1]
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV AX, WORD PTR DISPLAY_BUF[3]
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV AL, DISPLAY_BUF[5]
    MOV DISPLAY_BUF[4], AL
    MOV DISPLAY_BUF[5], CL
    JMP MAIN_LOOP

QUIT:
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

; 子程序：将 0..9 / A..F / a..f 转为 0..15（有效 CF=0，无效 CF=1）。
ASCII_TO_HEX PROC NEAR
    CMP AL, '0'
    JB  BAD_HEX
    CMP AL, '9'
    JBE IS_DIG
    CMP AL, 'A'
    JB  BAD_HEX
    CMP AL, 'F'
    JBE IS_UP
    CMP AL, 'a'
    JB  BAD_HEX
    CMP AL, 'f'
    JA  BAD_HEX
    SUB AL, 'a' - 10
    CLC
    RET
IS_UP:
    SUB AL, 'A' - 10
    CLC
    RET
IS_DIG:
    SUB AL, '0'
    CLC
    RET
BAD_HEX:
    STC
    RET
ASCII_TO_HEX ENDP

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
    MOV DX, 0682H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0680H
    OUT DX, AL
    MOV DX, 0682H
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
