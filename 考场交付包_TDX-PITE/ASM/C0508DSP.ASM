; C0508DSP  KK1+（MIR7）切换 DAC 四种波形，同时数码管最右位实时显示波形编号 1..4，Esc 退出。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0646H
    MOV AL, 81H
    OUT DX, AL
    MOV BYTE PTR CS:WAVE_IDX, 0
    MOV BYTE PTR CS:PHASE, 0

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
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
    ; 以旧掩码为基准，放通 IRQ7，保留系统原有中断位。
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    XOR BX, BX
    MOV BL, CS:WAVE_IDX
    MOV AL, SEG_CODES[BX]
    MOV DX, 0640H
    MOV AH, 0DFH
    XCHG AL, AH
    OUT DX, AL
    MOV DX, 0642H
    MOV AL, AH
    OUT DX, AL

    MOV AL, CS:PHASE
    CMP BL, 0
    JE  W_SAW
    CMP BL, 1
    JE  W_SQR
    CMP BL, 2
    JE  W_TRI

    AND AL, 0E0H
    JMP SEND_DAC
W_SAW:
    JMP SEND_DAC
W_SQR:
    CMP AL, 128
    JB  W_LO
    MOV AL, 0FFH
    JMP SEND_DAC
W_LO:
    XOR AL, AL
    JMP SEND_DAC
W_TRI:
    CMP AL, 128
    JB  W_UP
    MOV AH, 255
    SUB AH, AL
    MOV AL, AH
W_UP:
    SHL AL, 1

SEND_DAC:
    MOV DX, 0600H
    OUT DX, AL
    INC BYTE PTR CS:PHASE
    MOV CX, 1500
WAIT_PT:
    LOOP WAIT_PT

    MOV AH, 01H
    INT 16H
    JZ  BACK_MAIN
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  DO_QUIT_DSP
BACK_MAIN:
    JMP MAIN_LOOP
DO_QUIT_DSP:

    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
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
    MOV DX, 0642H
    XOR AL, AL
    OUT DX, AL
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    MOV AL, CS:WAVE_IDX
    INC AL
    AND AL, 03H
    MOV CS:WAVE_IDX, AL
    MOV BYTE PTR CS:PHASE, 0
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

WAVE_IDX DB 0
PHASE    DB 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
SEG_CODES    DB 06H, 5BH, 4FH, 66H
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
