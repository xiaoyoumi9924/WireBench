; C0108ADD  读取开关高低四位作为两个 4 位数相加，数码管显示两个加数与十进制和（00..30）。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255 为 PA/PB 输出、PC 全输入。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 89H，方式 0，A、B 口输出，C 口输入。
    MOV DX, 0606H
    MOV AL, 89H
    OUT DX, AL
    CALL BLANK_DISPLAY

; 大模块：主循环。拆分高低半字节求和，并转换成数码管段码持续刷新。
MAIN_LOOP:
    MOV DX, 0604H
    IN  AL, DX
    MOV AH, AL

    ; 提取高四位与低四位。
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    MOV BL, AL
    AND AH, 0FH
    MOV BH, AH

    ; 左两位显示两个十六进制加数，第 3 位显示分隔符，第 4 位留空。
    PUSH BX
    XOR BH, BH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[0], AL
    POP BX
    PUSH BX
    MOV BL, BH
    XOR BH, BH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[1], AL
    POP BX
    MOV BYTE PTR DISPLAY_BUF[2], 40H
    MOV BYTE PTR DISPLAY_BUF[3], 00H

    ; 求和后拆分为十位和个位显示在最右两位。
    MOV AL, BL
    ADD AL, BH
    XOR AH, AH
    MOV CL, 10
    DIV CL
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[4], AL
    MOV BL, AH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL

    CALL REFRESH_DISPLAY
    JMP MAIN_LOOP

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
