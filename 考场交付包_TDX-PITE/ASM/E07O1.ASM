;====================================================
; E07O1  实验七选做：8251自发自收a~z（9600bps, 8E1偶校验）+ 错帧检测
; 功能：填a~z到3000H自收发到4000H；遇帧错/溢出/奇偶错分别显示F/O/P
; 接线：8251 CS->IOY0，TXD短接RXD，8254 CS->IOY1，1.8432MHz->CLK2，OUT2->TXC/RXC
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、8254通道2设9600bps
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12             ; ★ 改编点：改波特率只改这里（4800=24, 2400=48, 1200=96）
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 二、8251初始化为8E1偶校验（40H复位 -> 7EH方式字 -> 37H允许收发）
    ; ★ 改编点：方式字7EH=01111110B（1停止,偶校验,8位,x16；奇校验改5EH，无校验改4EH）
    MOV DX, 0602H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 7EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

    ; 三、在0000:3000H预填26个小写字母'a'~'z'
    XOR AX, AX
    MOV ES, AX
    MOV SI, 3000H
    MOV CX, 26             ; ★ 改编点：改字符数量调CX（如0~9改10，同时下面CX同步改）
    MOV AL, 'a'            ; ★ 改编点：改起始字符（大写字母改'A'，数字改'0'）
FILL_SOURCE:
    MOV ES:[SI], AL
    INC SI
    INC AL
    LOOP FILL_SOURCE

    MOV SI, 3000H
    MOV DI, 4000H
    MOV CX, 26             ; ★ 改编点：与上面填充字节数保持一致

    ; 四、带错误检测的逐字节收发
TRANSFER_BYTE:
    MOV DX, 0602H

WAIT_TX:
    IN  AL, DX
    TEST AL, 38H           ; 检测状态字D5(FE帧错)/D4(OE溢出)/D3(PE奇偶错)
    JNZ SERIAL_ERROR
    TEST AL, 01H
    JZ  WAIT_TX
    MOV AL, ES:[SI]
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H

WAIT_RX:
    IN  AL, DX
    TEST AL, 38H           ; 接收前再次检测3类通信错误
    JNZ SERIAL_ERROR
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX
    MOV ES:[DI], AL
    INC SI
    INC DI
    LOOP TRANSFER_BYTE

    MOV AX, 4C00H
    INT 21H

    ; 五、通信异常处理：依次判断帧错(F) / 溢出(O) / 奇偶错(P)并打印提示
SERIAL_ERROR:
    MOV BL, 'F'            ; ★ 改编点：改错误提示字母可改'F'/'O'/'P'
    TEST AL, 20H           ; D5=FE 帧错
    JNZ REPORT_ERROR
    MOV BL, 'O'
    TEST AL, 10H           ; D4=OE 溢出错
    JNZ REPORT_ERROR
    MOV BL, 'P'            ; D3=PE 奇偶校验错
REPORT_ERROR:
    MOV DX, 0602H
    MOV AL, 10H            ; 写ER=1清除8251错误标志
    OUT DX, AL
    MOV DL, BL
    MOV AH, 02H
    INT 21H
    MOV AX, 4C01H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
