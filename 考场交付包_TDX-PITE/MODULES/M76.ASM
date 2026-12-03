; M76  在六位数码管中间四位稳定显示 PASS，演示非数字字母段码的动态扫描。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255 为 A、B、C 口均输出。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV DX, 0606H
    MOV AL, 80H
    OUT DX, AL

; 大模块：主循环。依次扫描 6 位缓冲，显示中间四位 PASS。
REFRESH:
    XOR SI, SI
NEXT_POS:
    MOV AL, 0FFH
    MOV DX, 0600H
    OUT DX, AL
    MOV AL, MSG_SEG[SI]
    MOV DX, 0602H
    OUT DX, AL
    MOV AL, DIGIT_MASKS[SI]
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 0200H
HOLD_POS:
    LOOP HOLD_POS
    INC SI
    CMP SI, 6
    JB  NEXT_POS
    JMP REFRESH

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
; 空、P(73H)、A(77H)、S(6DH)、S(6DH)、空。
MSG_SEG     DB 00H, 73H, 77H, 6DH, 6DH, 00H
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
