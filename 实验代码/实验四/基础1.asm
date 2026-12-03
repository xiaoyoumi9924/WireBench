; E04B1  向 ADC0809 端口写任意字节启动 IN0 转换，软件延时后读取 8 位结果。
; 接线提示：1 MHz 接 CLK。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
SAMPLE:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL

    MOV CX, 2000

; 给 ADC 留出转换时间，等待结束后再读取。
WAIT_CONVERSION:
    LOOP WAIT_CONVERSION

    IN  AL, DX
    MOV VALUE, AL
    JMP SAMPLE

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
