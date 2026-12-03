; B09_KEY_TO_SEG  4×4 键盘按哪键数码管显示 0~F（单键识别保底）。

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
    CALL SHOW_CUR
    CALL SCAN_KEY
    JC  MAIN_LP
    MOV BX, OFFSET SEG_TAB
    XLAT
    MOV CUR_SEG, AL
    JMP MAIN_LP

    ; 子程序：更新段码与位选，驱动数码管显示。
SHOW_CUR PROC NEAR
    MOV DX, 0600H
    MOV AL, 0FFH
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, CUR_SEG
    OUT DX, AL
    MOV DX, 0600H
    MOV AL, 0FEH
    OUT DX, AL
    MOV CX, 200H
SC_D: LOOP SC_D
    RET
SHOW_CUR ENDP

SCAN_KEY PROC NEAR
    MOV DX, 0600H
    MOV AL, 0F0H
    OUT DX, AL
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 0FH
    CMP AL, 0FH
    JE  NO_KEY
    MOV CX, 800H
SK_DB: LOOP SK_DB
    XOR SI, SI
COL_LP:
    MOV DX, 0600H
    MOV AL, COL_PAT[SI]
    OUT DX, AL
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 0FH
    CMP AL, 0FH
    JNE FOUND_ROW
    INC SI
    CMP SI, 4
    JB  COL_LP
NO_KEY:
    STC
    RET
FOUND_ROW:
    XOR BL, BL
ROW_LP:
    SHR AL, 1
    JNC GOT_RC
    INC BL
    JMP ROW_LP
GOT_RC:
    SHL BL, 1
    SHL BL, 1
    MOV AX, SI
    ADD AL, BL
    CLC
    RET
SCAN_KEY ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
SEG_TAB DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH,77H,7CH,39H,5EH,79H,71H
COL_PAT DB 0FEH, 0FDH, 0FBH, 0F7H
CUR_SEG DB 40H
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START