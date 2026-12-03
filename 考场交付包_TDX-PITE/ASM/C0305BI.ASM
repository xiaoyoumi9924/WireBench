; C0305BI  双脉冲双向切换 DAC 四种波形（KK1+ 下一波形，KK2+ 上一波形），Esc 退出。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV BYTE PTR CS:SEL_WAVE, 0

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[38H]
    MOV OLD_IRQ6_OFF, AX
    MOV AX, ES:[38H+2]
    MOV OLD_IRQ6_SEG, AX
    MOV WORD PTR ES:[38H], OFFSET HANDLE_IRQ6
    MOV WORD PTR ES:[38H+2], CS
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    ; 以旧掩码为基准，放通 IRQ6、IRQ7，保留系统原有中断位。
    AND AL, 03FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询键盘处理退出，硬件中断在后台响应。
MAIN_LOOP:
    XOR BX, BX
    MOV BL, CS:SEL_WAVE
    MOV SI, BX
    SHL SI, 1
    CALL WORD PTR WAVE_ROUTINES[SI]

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
    CLI
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ6_OFF
    MOV ES:[38H], AX
    MOV AX, OLD_IRQ6_SEG
    MOV ES:[38H+2], AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ6:
    PUSH AX
    MOV AL, CS:SEL_WAVE
    INC AL
    AND AL, 03H
    MOV CS:SEL_WAVE, AL
    ; 给主 8259 发送 EOI（66H），结束 IRQ6。
    MOV AL, 66H
    OUT 20H, AL
    POP AX
    IRET

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    MOV AL, CS:SEL_WAVE
    DEC AL
    AND AL, 03H
    MOV CS:SEL_WAVE, AL
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

SEL_WAVE DB 0

; 子程序：样值逐步增加，回到起点后形成下一周期的锯齿波。
SAWTOOTH PROC NEAR
    XOR AL, AL
SAW_LP:
    CALL OUT_PT
    JC  SAW_END
    INC AL
    JNZ SAW_LP
SAW_END:
    RET
SAWTOOTH ENDP

; 子程序：在高、低电平间切换并保持，形成方波。
SQUARE_WAVE PROC NEAR
    XOR AL, AL
    MOV CX, 128
SQ_LO:
    CALL OUT_PT
    JC  SQ_END
    LOOP SQ_LO
    MOV AL, 0FFH
    MOV CX, 128
SQ_HI:
    CALL OUT_PT
    JC  SQ_END
    LOOP SQ_HI
SQ_END:
    RET
SQUARE_WAVE ENDP

; 子程序：先递增样值再递减样值，形成三角波。
TRIANGLE_WAVE PROC NEAR
    XOR AL, AL
TR_UP:
    CALL OUT_PT
    JC  TR_END
    INC AL
    CMP AL, 0FFH
    JNE TR_UP
TR_DN:
    CALL OUT_PT
    JC  TR_END
    DEC AL
    JNZ TR_DN
TR_END:
    RET
TRIANGLE_WAVE ENDP

; 子程序：每档样值维持一段时间，再跳到下一档，形成阶梯波。
STAIRCASE PROC NEAR
    XOR SI, SI
    MOV DI, 8 - 1
ST_LP:
    MOV AX, 255
    MUL SI
    DIV DI
    MOV CX, 32
ST_H:
    CALL OUT_PT
    JC  ST_END
    LOOP ST_H
    INC SI
    CMP SI, 8
    JB  ST_LP
ST_END:
    RET
STAIRCASE ENDP

OUT_PT PROC NEAR
    CMP BL, CS:SEL_WAVE
    JNE PT_CHG
    PUSH DX
    PUSH CX
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 2000
PT_W:
    LOOP PT_W
    POP CX
    POP DX
    CLC
    RET
PT_CHG:
    STC
    RET
OUT_PT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK      DB 0
OLD_IRQ6_OFF  DW 0
OLD_IRQ6_SEG  DW 0
OLD_IRQ7_OFF  DW 0
OLD_IRQ7_SEG  DW 0
WAVE_ROUTINES DW OFFSET SAWTOOTH, OFFSET SQUARE_WAVE
              DW OFFSET TRIANGLE_WAVE, OFFSET STAIRCASE
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
