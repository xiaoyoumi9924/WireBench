; C0107SW  8255 开关状态变化经 8251（9600/8N1）回环发送，收到后驱动 8 位 LED。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 设置 8254：通道 2 设为方式 3，初值按低、高字节顺序写入。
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
    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。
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

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    MOV DX, 0680H
    IN  AL, DX
    CMP SW_VALID, 0
    JE  TRY_TX
    CMP AL, LAST_SW
    JE  CHECK_RX
TRY_TX:
    MOV BL, AL
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL
    MOV LAST_SW, AL
    MOV SW_VALID, 1

CHECK_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  MAIN_LOOP
    MOV DX, 0600H
    IN  AL, DX
    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。
    MOV DX, 0682H
    OUT DX, AL
    JMP MAIN_LOOP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
LAST_SW  DB 0
SW_VALID DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
