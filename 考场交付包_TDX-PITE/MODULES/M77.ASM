; M77  把 0..255 的单字节拆成百位、十位、个位三位十进制，显示在数码管最右三位。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。把 BYTE_VAL 拆成百、十、个位写入右侧三位缓冲。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV DX, 0606H
    MOV AL, 80H
    OUT DX, AL

    XOR AH, AH
    MOV AL, BYTE_VAL
    MOV CL, 100
    DIV CL
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISP_BUF[3], AL

    MOV AL, AH
    XOR AH, AH
    MOV CL, 10
    DIV CL
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISP_BUF[4], AL
    MOV BL, AH
    MOV AL, SEG_CODES[BX]
    MOV DISP_BUF[5], AL

; 大模块：主循环。循环动态扫描六位数码管。
REFRESH:
    XOR SI, SI
NEXT_D:
    MOV AL, 0FFH
    MOV DX, 0600H
    OUT DX, AL
    MOV AL, DISP_BUF[SI]
    MOV DX, 0602H
    OUT DX, AL
    MOV AL, DIGIT_MASKS[SI]
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 0200H
HOLD_D:
    LOOP HOLD_D
    INC SI
    CMP SI, 6
    JB  NEXT_D
    JMP REFRESH

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
BYTE_VAL    DB 235
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H, 7FH, 6FH
DISP_BUF    DB 00H, 00H, 00H, 00H, 00H, 00H
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
