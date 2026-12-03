; E01O2  用 TEST 检查 A 口的最低位 K0，再选择要送往 B 口的灯码。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

READ_SWITCH:
    MOV DX, 0640H
    IN  AL, DX
    TEST AL, 01H
    JZ  LIGHT_LOW
    MOV AL, 0F0H
    JMP WRITE_LED

LIGHT_LOW:
    MOV AL, 0FH
WRITE_LED:
    MOV DX, 0642H
    OUT DX, AL
    JMP READ_SWITCH

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
