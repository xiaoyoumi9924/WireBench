;====================================================
; E08O1  实验八选做一：拨码开关K0~K5分别控制6位学号的亮/灭
; 现象：K0控制最左位、K5控制最右位；开关=1显示对应学号位，=0熄灭
; 接线：8255 CS->IOY0，PA->位选，PB->段码，PC0~PC5<-K0~K5
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255：89H=10001001B（PA/PB输出，PC高低8位全部输入）
    MOV DX, 0606H
    MOV AL, 89H
    OUT DX, AL
    CALL BLANK_DISPLAY

    ; 二、主循环：读PC口6个开关位，逐位决定显示学号还是熄灭
MAIN_LOOP:
    MOV DX, 0604H
    IN  AL, DX             ; 读入K0~K7状态
    MOV CH, AL             ; ★ 改编点：若要求开关0亮、开关1灭，在此前加 NOT AL
    XOR SI, SI
SCAN_POSITION:
    MOV AH, DIGIT_MASKS[SI]
    XOR AL, AL             ; 默认段码=00H（熄灭）
    SHR CH, 1              ; 右移将第SI位开关移入CF
    JNC SEND_POSITION      ; CF=0表示该开关关闭，保持熄灭
    XOR BX, BX
    MOV BL, STUDENT_DIGITS[SI] ; 开关为1，取第SI位学号数字
    MOV AL, SEG_CODES[BX]      ; 查共阴段码
SEND_POSITION:
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  SCAN_POSITION
    JMP MAIN_LOOP

SHOW_DIGIT PROC NEAR
    MOV DX, 0602H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0600H
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, AH
    OUT DX, AL
    RET
SHOW_DIGIT ENDP

BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
            DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
; ★ 改编点：把下面6个数直接改成题目要求或你自己的6位学号/编号（0~15对应0~F）
STUDENT_DIGITS DB 3, 4, 5, 6, 7, 8
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
