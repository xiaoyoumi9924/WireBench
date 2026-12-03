; C0701CMD  串口远程指令控 LED：0..7 翻转对应灯，A 全亮、C 全灭，经 8251 回环生效，Esc 退出。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8254 CH2（9600 波特）、8251（8N1）与 8255 B 口输出。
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

    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0686H
    MOV AL, 90H
    OUT DX, AL
    MOV LED_STATE, 0
    MOV DX, 0682H
    XOR AL, AL
    OUT DX, AL

; 大模块：主循环。读取控制台按键经串口发送，接收回环字节后解析执行 LED 命令。
MAIN_LOOP:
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
    MOV AH, 01H
    INT 10H

    CMP AL, '0'
    JB  CHK_ALPHA
    CMP AL, '7'
    JA  CHK_ALPHA
    SUB AL, '0'
    MOV CL, AL
    MOV AL, 01H
    SHL AL, CL
    XOR LED_STATE, AL
    JMP APPLY_LED

CHK_ALPHA:
    CMP AL, 'A'
    JE  SET_ALL
    CMP AL, 'a'
    JE  SET_ALL
    CMP AL, 'C'
    JE  CLR_ALL
    CMP AL, 'c'
    JE  CLR_ALL
    JMP MAIN_LOOP

SET_ALL:
    MOV LED_STATE, 0FFH
    JMP APPLY_LED
CLR_ALL:
    MOV LED_STATE, 00H

APPLY_LED:
    MOV AL, LED_STATE
    MOV DX, 0682H
    OUT DX, AL
    JMP MAIN_LOOP

QUIT:
    MOV DX, 0682H
    XOR AL, AL
    OUT DX, AL
    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
LED_STATE DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
