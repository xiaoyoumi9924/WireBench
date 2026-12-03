;====================================================
; E07B2  实验七基础题二：8251自发自收10字节（9600bps, 8N1）
; 功能：从0000:3000H发送10字节，自环接收后存入0000:4000H
; 接线：8251 CS->IOY0，TXD短接RXD，8254 CS->IOY1，1.8432MHz->CLK2，OUT2->TXC/RXC
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、8254通道2分频产生16倍波特率时钟（初值 = 115200 / 波特率）
    ; ★ 改编点：改波特率只改下面 MOV AX, 初值（4800改24，2400改48，1200改96）
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 二、8251软复位与初始化（复位 -> 写方式字 -> 写命令字允许收发）
    ; ★ 改编点：下面方式字默认8N1无校验；改偶/奇校验或停止位时直接改方式字；命令字37H同时允许收发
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

    ; 三、设置收发缓冲区地址及字节数
    XOR AX, AX
    MOV ES, AX
    MOV SI, 3000H          ; ★ 改编点：源数据区偏移（0000:3000H，实验前需在内存窗口预填数据）
    MOV DI, 4000H          ; ★ 改编点：接收区偏移（0000:4000H，运行完在此检查收发一致）
    MOV CX, 10             ; ★ 改编点：改传输字节数只改CX（如16字节改16）

    ; 四、逐字节轮询发送并自环接收
TRANSFER_BYTE:
    MOV DX, 0602H

WAIT_TX:                   ; 等TxRDY=1发送缓冲空
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV AL, ES:[SI]        ; 取待发送字节
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H

WAIT_RX:                   ; 等RxRDY=1收到数据
    IN  AL, DX
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX             ; 读入接收字节
    MOV ES:[DI], AL
    INC SI
    INC DI
    LOOP TRANSFER_BYTE

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
