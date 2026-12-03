; C0208REV  外扩 SRAM 数据块逆序搬移（0000..000F -> 0020..002F），数码管显示目标区前六字节。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。填充源区、逆序拷贝到目标区并装载显示缓冲。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

    ; 外扩 SRAM 的段地址是 8000H，写入 00H..0FH。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV CX, 16
INIT_SRC:
    MOV AX, SI
    MOV ES:[SI], AL
    INC SI
    LOOP INIT_SRC

    ; 源指针从 000FH 递减，目标指针从 0020H 递增完成逆序搬移。
    MOV SI, 000FH
    MOV DI, 0020H
    MOV CX, 16
REV_COPY:
    MOV AL, ES:[SI]
    MOV ES:[DI], AL
    DEC SI
    INC DI
    LOOP REV_COPY

    ; 读取目标区前 6 个字节转换为十六进制段码。
    XOR SI, SI
    MOV DI, 0020H
LOAD_DISP:
    XOR BX, BX
    MOV BL, ES:[DI]
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[SI], AL
    INC SI
    INC DI
    CMP SI, 6
    JB  LOAD_DISP

; 大模块：主循环。持续动态扫描六位数码管。
MAIN_LOOP:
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
