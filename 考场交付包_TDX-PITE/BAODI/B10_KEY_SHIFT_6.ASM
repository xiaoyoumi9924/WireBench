; B10_KEY_SHIFT_6  4×4 键盘连续输入 6 位滚屏（按 F 键清屏）。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    CALL REFRESH_6
    CALL GET_KEY
    JC  MAIN_LP
    CMP AL, 0FH
    JE  DO_CLR
    MOV BX, OFFSET SEG_TAB
    XLAT
    MOV AH, AL

    MOV SI, 0
SHF_LP:
    MOV AL, DISP_BUF[SI+1]
    MOV DISP_BUF[SI], AL
    INC SI
    CMP SI, 5
    JB  SHF_LP
    MOV DISP_BUF[5], AH
    JMP WAIT_UP
DO_CLR:
    MOV SI, 0
CLR_LP:
    MOV DISP_BUF[SI], 0
    INC SI
    CMP SI, 6
    JB  CLR_LP
WAIT_UP:
    CALL REFRESH_6
    MOV DX, 0600H
    MOV AL, 0F0H
    OUT DX, AL
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 0FH
    CMP AL, 0FH
    JNE WAIT_UP
    JMP MAIN_LP

    ; 子程序：更新段码与位选，驱动数码管显示。
REFRESH_6 PROC NEAR
    PUSH SI
    XOR SI, SI
R6_LP:
    MOV DX, 0600H
    MOV AL, 0FFH
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, DISP_BUF[SI]
    OUT DX, AL
    MOV DX, 0600H
    MOV AL, BIT_MASK[SI]
    OUT DX, AL
    MOV CX, 120H
R6_D: LOOP R6_D
    INC SI
    CMP SI, 6
    JB  R6_LP
    POP SI
    RET
REFRESH_6 ENDP

GET_KEY PROC NEAR
    MOV DX, 0600H
    MOV AL, 0F0H
    OUT DX, AL
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 0FH
    CMP AL, 0FH
    JE  GK_NO
    CALL REFRESH_6
    XOR SI, SI
GK_COL:
    MOV DX, 0600H
    MOV AL, COL_PAT[SI]
    OUT DX, AL
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 0FH
    CMP AL, 0FH
    JNE GK_ROW
    INC SI
    CMP SI, 4
    JB  GK_COL
GK_NO:
    STC
    RET
GK_ROW:
    XOR BL, BL
GK_RLP:
    SHR AL, 1
    JNC GK_OK
    INC BL
    JMP GK_RLP
GK_OK:
    SHL BL, 1
    SHL BL, 1
    MOV AX, SI
    ADD AL, BL
    CLC
    RET
GET_KEY ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
SEG_TAB  DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH,77H,7CH,39H,5EH,79H,71H
BIT_MASK DB 0FEH,0FDH,0FBH,0F7H,0EFH,0DFH
COL_PAT  DB 0FEH,0FDH,0FBH,0F7H
DISP_BUF DB 0,0,0,0,0,0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START