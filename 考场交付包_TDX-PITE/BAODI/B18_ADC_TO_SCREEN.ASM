; B18_ADC_TO_SCREEN  ADC0809 采电压直接十六进制打印到屏幕（免 8255）。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 300H
W1: LOOP W1
    IN  AL, DX
    CALL PRINT_HEX
    MOV DL, ' '
    MOV AH, 02H
    INT 21H
    MOV CX, 0FFFFH
W2: NOP
    LOOP W2
    JMP MAIN_LP

    ; 子程序：将当前字符或转换后的数值送到屏幕。
PRINT_HEX PROC NEAR
    PUSH AX
    PUSH CX
    PUSH DX
    PUSH AX
    MOV CL, 4
    SHR AL, CL
    CALL PRT_NIB
    POP AX
    AND AL, 0FH
    CALL PRT_NIB
    POP DX
    POP CX
    POP AX
    RET
PRT_NIB:
    ADD AL, 30H
    CMP AL, 39H
    JBE PN_GO
    ADD AL, 7
PN_GO:
    MOV DL, AL
    MOV AH, 02H
    INT 21H
    RET
PRINT_HEX ENDP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START