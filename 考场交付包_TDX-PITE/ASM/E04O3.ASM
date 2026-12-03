;====================================================
; E04O3  实验四选做三：ADC0809中断方式（EOC触发IR7）+ LED显示
; 接线：ADC CS->IOY0，EOC->主片IR7，8255 CS->IOY1，PB->D0~D7
; 操作：运行后调电位器观察LED变化，按PC键盘ESC退出
;====================================================

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 一、初始化8255（PB输出LED）
    MOV DX, 0646H
    MOV AL, 99H
    OUT DX, AL

    ; 二、保存旧向量/掩码并安装IR7中断
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 07FH           ; ★ 改编点：07FH放通IR7；改IR6时改为0BFH
    OUT 21H, AL
    STI
    NOP

    ; 三、启动新一次转换，置忙标志
SAMPLE:
    MOV BYTE PTR CS:BUSY_CONVERSION, 1

    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL             ; 启动ADC0809，转换完由EOC上升沿触发IR7

    ; 四、主循环：等待中断清零忙标志，同时轮询ESC退出
MAIN_LOOP:
    CMP BYTE PTR CS:BUSY_CONVERSION, 0
    JE  SAMPLE             ; 本次已完成，立即启动下一次采样

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出前恢复现场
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

    ; 五、IR7中断服务程序：读取ADC结果并刷新LED
HANDLE_IRQ7:
    PUSH AX
    PUSH DX
    PUSH DS
    CMP BYTE PTR CS:BUSY_CONVERSION, 0
    JE  ADC_EOI            ; 防止伪中断重复读取

    MOV AX, DGROUP
    MOV DS, AX
    MOV DX, 0600H
    IN  AL, DX             ; 读入8位转换值
    MOV VALUE, AL

    MOV DX, 0642H         ; ★ 改编点：若要增加阈值报警/反转显示，在此处加工AL再输出
    OUT DX, AL

    MOV BYTE PTR CS:BUSY_CONVERSION, 0 ; 通知主循环可启动下一次转换

ADC_EOI:
    MOV AL, 67H            ; ★ 改编点：IR7特殊EOI=67H（改IR6时改66H）
    OUT 20H, AL
    POP DS
    POP DX
    POP AX
    IRET

BUSY_CONVERSION DB 0

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
VALUE DB 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
