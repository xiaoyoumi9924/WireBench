; C478MON  三模块 04+07+08：ADC 采样在数码管显电压 X.XX V，并经 8251 回环打印十六进制码。
; 接线提示：TXD 接 RXD。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 设置 8254：通道 2 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV DX, 0682H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 06C0H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 300
WAIT_A:
    LOOP WAIT_A
    IN  AL, DX
    MOV VALUE, AL

    CALL UPDATE_VOLT
    CALL REFRESH_DISPLAY

    INC FRAME_CNT
    CMP FRAME_CNT, 25
    JB  CHECK_RX
    MOV FRAME_CNT, 0
    MOV DX, 0682H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    MOV AL, VALUE
    MOV DX, 0680H
    OUT DX, AL

CHECK_RX:
    MOV DX, 0682H
    IN  AL, DX
    TEST AL, 02H
    JZ  CHECK_ESC
    MOV DX, 0680H
    IN  AL, DX
    CALL PRINT_HEX_BYTE
    MOV AH, 01H
    MOV AL, ' '
    INT 10H

; 检查是否按下 Esc，决定继续运行还是退出。
CHECK_ESC:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

    ; 子程序：把最新状态同步到供主循环使用的变量。
UPDATE_VOLT PROC NEAR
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
UPDATE_VOLT ENDP

; 子程序：先输出高四位，再输出低四位，屏幕显示两位十六进制。
PRINT_HEX_BYTE PROC NEAR
    PUSH AX
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    CALL PRINT_NIB
    POP AX
    AND AL, 0FH
    CALL PRINT_NIB
    RET
PRINT_HEX_BYTE ENDP

    ; 子程序：将当前字符或转换后的数值送到屏幕。
PRINT_NIB PROC NEAR
    ADD AL, '0'
    CMP AL, '9'
    JBE PN_O
    ADD AL, 7
PN_O:
    MOV AH, 01H
    INT 10H
    RET
PRINT_NIB ENDP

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
FRAME_CNT   DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
