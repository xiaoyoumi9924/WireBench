; E07B1  用 8254 的通道 2 为 8251 提供 16 倍波特时钟，8251 配置为 1200、8N1。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 设置 8254：通道 2 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 96
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV DX, 0602H
    XOR AL, AL
    ; 即使上一次停在同步模式，也先进入命令状态。
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 33H
    OUT DX, AL

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV DX, 0600H
    MOV AL, 55H
    OUT DX, AL
    JMP WAIT_TX

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
