; C0408ADC  ADC0809 采样值实时显示在数码管上（左 2 位十六进制，右 3 位电压 X.XX V）。
; 接线提示：ADJ 接 IN0。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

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
    CALL BLANK_DISPLAY

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0640H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 400
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    MOV VALUE, AL

    CALL UPDATE_BUFFER

    MOV CX, 12
SHOW_FRAMES:
    PUSH CX
    CALL REFRESH_DISPLAY
    POP CX
    LOOP SHOW_FRAMES
    JMP MAIN_LOOP

    ; 子程序：把最新状态同步到供主循环使用的变量。
UPDATE_BUFFER PROC NEAR
    MOV AL, VALUE
    MOV AH, AL
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[0], AL

    MOV BL, AH
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[1], AL
    MOV BYTE PTR DISPLAY_BUF[2], 00H

    XOR AH, AH
    MOV AL, VALUE
    MOV CX, 500
    MUL CX
    MOV CX, 255
    DIV CX

    XOR DX, DX
    MOV CX, 100
    DIV CX
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    OR  AL, 80H
    MOV DISPLAY_BUF[3], AL

    MOV AX, DX
    MOV CL, 10
    DIV CL
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[4], AL

    MOV BL, AH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    RET
UPDATE_BUFFER ENDP

; 子程序：依次刷新各位数码管，让缓冲区内容连续显示。
REFRESH_DISPLAY PROC NEAR
    XOR SI, SI
REFRESH_NEXT:
    MOV AL, DISPLAY_BUF[SI]
    MOV AH, DIGIT_MASKS[SI]
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  REFRESH_NEXT
    CALL BLANK_DISPLAY
    RET
REFRESH_DISPLAY ENDP

; 子程序：换位前先关显示，再送段码和位选，避免换位时串亮。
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

; 子程序：关闭所有位选，使数码管熄屏。
BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。
HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400

; 延时保持当前位亮起，也给按键扫描留出稳定时间。
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
            DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
DISPLAY_BUF DB 6 DUP(0)
VALUE       DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
