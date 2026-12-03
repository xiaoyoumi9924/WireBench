;====================================================
; E05O1  实验五选做：按单脉冲KK1+(IR7)切换4种DAC波形
; 顺序：0=锯齿波 -> 1=方波 -> 2=三角波 -> 3=阶梯波 -> 循环
; 接线：DAC CS->IOY0，KK1+->主片IR7，示波器接OUT1（ESC退出）
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV BYTE PTR CS:SELECTED_WAVE, 0 ; ★ 改编点：上电默认波形（0锯齿/1方波/2三角/3阶梯）

    ; 一、安装IR7中断向量（KK1+按键切波）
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
    AND AL, 07FH           ; 放通IR7，保留系统IR4
    OUT 21H, AL
    STI

    ; 二、主循环：查函数指针表播放当前选中波形，按ESC退出
MAIN_LOOP:
    XOR BX, BX
    MOV BL, CS:SELECTED_WAVE
    MOV SI, BX
    SHL SI, 1              ; 字表索引 = 波形编号 * 2
    CALL WORD PTR WAVE_ROUTINES[SI]

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出恢复现场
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

    ; 三、IR7中断：波形编号+1并在0~3循环
    ; ★ 改编点：若只循环2种波形(0/1)，将下面 AND AL, 03H 改为 AND AL, 01H
HANDLE_IRQ7:
    PUSH AX
    MOV AL, CS:SELECTED_WAVE
    INC AL
    AND AL, 03H
    MOV CS:SELECTED_WAVE, AL
    MOV AL, 67H            ; IR7特殊EOI
    OUT 20H, AL
    POP AX
    IRET

SELECTED_WAVE DB 0

    ; 四、4种波形子程序（每次输出前检测切波标志CF=1即立刻中止当前波）
; 子程序：样值逐步增加，回到起点后形成锯齿波
SAWTOOTH PROC NEAR
    XOR AL, AL
SAW_SAMPLE:
    CALL OUTPUT_SAMPLE
    JC  SAW_DONE
    INC AL                 ; ★ 改编点：改下降锯齿波用 DEC AL
    JNZ SAW_SAMPLE
SAW_DONE:
    RET
SAWTOOTH ENDP

SQUARE_WAVE PROC NEAR
    XOR AL, AL
    MOV CX, 128            ; ★ 改编点：改占空比调高低电平两个CX
SQUARE_LOW:
    CALL OUTPUT_SAMPLE
    JC  SQUARE_DONE
    LOOP SQUARE_LOW
    MOV AL, 0FFH
    MOV CX, 128
SQUARE_HIGH:
    CALL OUTPUT_SAMPLE
    JC  SQUARE_DONE
    LOOP SQUARE_HIGH
SQUARE_DONE:
    RET
SQUARE_WAVE ENDP

TRIANGLE_WAVE PROC NEAR
    XOR AL, AL
TRIANGLE_UP:
    CALL OUTPUT_SAMPLE
    JC  TRIANGLE_DONE
    INC AL
    CMP AL, 0FFH
    JNE TRIANGLE_UP

TRIANGLE_DOWN:
    CALL OUTPUT_SAMPLE
    JC  TRIANGLE_DONE
    DEC AL
    JNZ TRIANGLE_DOWN
TRIANGLE_DONE:
    RET
TRIANGLE_WAVE ENDP

STAIRCASE PROC NEAR
    XOR SI, SI
    MOV DI, 8 - 1
STAIR_NEXT:
    MOV AX, 255
    MUL SI
    DIV DI
    MOV CX, 32
STAIR_REPEAT:
    CALL OUTPUT_SAMPLE
    JC  STAIR_DONE
    LOOP STAIR_REPEAT
    INC SI
    CMP SI, 8
    JB  STAIR_NEXT
STAIR_DONE:
    RET
STAIRCASE ENDP

    ; 五、输出样点并实时检查是否发生切波中断（CF=1表示已切波）
; 子程序：把当前样值写入 DAC，并保持到下一次更新
OUTPUT_SAMPLE PROC NEAR
    CMP BL, CS:SELECTED_WAVE
    JNE OUTPUT_CHANGED
    PUSH DX
    PUSH CX
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 2000
SAMPLE_HOLD:
    LOOP SAMPLE_HOLD
    POP CX
    POP DX

    CLC
    RET
OUTPUT_CHANGED:
    STC
    RET
OUTPUT_SAMPLE ENDP

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
; ★ 改编点：调整切换顺序时，调换下面4个波形入口地址的排列即可
WAVE_ROUTINES DW OFFSET SAWTOOTH, OFFSET SQUARE_WAVE
              DW OFFSET TRIANGLE_WAVE, OFFSET STAIRCASE
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
