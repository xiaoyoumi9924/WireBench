; C0710PRN  PC 控制台打字经 8251（9600/8N1）回环收发并实时打印到输出区（Esc 退出）。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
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

; 大模块：主循环。重复执行实验功能，并查询键盘退出。
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  CHECK_RX
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  QUIT

    MOV BL, AL
    MOV CX, 0FFFFH
    MOV DX, 0602H

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JNZ TX_OK
    LOOP WAIT_TX
    JMP CHECK_RX
TX_OK:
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
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
