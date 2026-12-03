;====================================================
; E03B1  实验三基础题一：8259单中断，每按KK1+打印字符'7'
; 接线：单脉冲KK1+ -> 主片8259 IR7（按PC键盘ESC退出）
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV WORD PTR CS:PENDING, 0

    ; 一、关中断，保存旧向量/旧掩码，安装IR7中断服务程序
    CLI
    XOR AX, AX
    MOV ES, AX             ; ES=0000H指向中断向量表
    IN  AL, 21H            ; 读主片8259原屏蔽字OCW1（保留系统IR4联机位）
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 07FH           ; ★ 改编点：07FH=01111111B放通IR7；改IR6时用 0BFH(10111111B)
    OUT 21H, AL
    STI                    ; 开中断

    ; 二、主循环：检测到中断事件则显示字符，并轮询ESC退出
MAIN_LOOP:
    CLI
    CMP WORD PTR CS:PENDING, 0
    JE  NO_EVENT
    DEC WORD PTR CS:PENDING
    STI
    MOV AH, 01H            ; TDX系统显示字符功能（与讲义INT 10H一致）
    MOV AL, '7'            ; ★ 改编点：改题目要求的显示字符只改这里（如 '6' 或 'A'）
    INT 10H
    JMP CHECK_ESCAPE

NO_EVENT:
    STI

CHECK_ESCAPE:
    MOV AH, 01H            ; 查询PC键盘缓冲区
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH            ; 1BH=ESC键ASCII码
    JNE MAIN_LOOP

    ; 三、退出前恢复原8259掩码与中断向量
    CLI
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

    ; 四、IR7中断服务程序：只置位标志并发特殊EOI，耗时显示放主循环更安全
HANDLE_IRQ7:
    INC WORD PTR CS:PENDING
    PUSH AX
    MOV AL, 67H            ; ★ 改编点：特殊EOI（IR7=67H；改IR6时改为66H，或通用EOI 20H）
    OUT 20H, AL
    POP AX
    IRET

PENDING DW 0

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
