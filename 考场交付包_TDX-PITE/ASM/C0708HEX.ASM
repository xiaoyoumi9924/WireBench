; C0708HEX  PC 控制台打字经 8251（9600/8N1）回环收发，数码管最右两位显示收到字节的十六进制码。
; 接线提示：TXD 接 RXD。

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

    MOV DX, 0602H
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
    MOV DX, 0686H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

; 大模块：主循环。重复执行实验功能，并查询键盘退出。
MAIN_LOOP:
    CALL REFRESH_DISPLAY

    MOV AH, 01H
    INT 16H
    JZ  CHECK_RX
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  QUIT
    MOV BL, AL
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL

CHECK_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  MAIN_LOOP
    MOV DX, 0600H
    IN  AL, DX
    MOV AH, AL
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[4], AL
    MOV BL, AH
    AND BL, 0FH
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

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
    MOV DX, 0682H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0680H
    OUT DX, AL
    MOV DX, 0682H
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
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
