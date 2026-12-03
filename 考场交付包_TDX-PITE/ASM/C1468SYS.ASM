; C1468SYS  四模块 01+04+06+08：PC4 开关切采样频率（1Hz/4Hz），8254 定时采 ADC，数码管显十六进制+电压。
; 接线提示：18.432 kHz 接 CLK0，OUT0 接 MIR7。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 89H，方式 0，A、B 口输出，C 口输入。
    MOV DX, 0606H
    MOV AL, 89H
    OUT DX, AL
    CALL BLANK_DISPLAY
    MOV BYTE PTR CS:SAMPLE_REQ, 1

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
    MOV DX, 0604H
    IN  AL, DX
    AND AL, 10H
    CMP AL, LAST_SPD
    JE  CHECK_SAMPLE
    MOV LAST_SPD, AL
    MOV AX, 18432
    OR  AL, AL
    CMP LAST_SPD, 0
    JE  APPLY_SPD
    MOV AX, 4608
APPLY_SPD:
    CLI
    CALL SET_PIT
    STI

CHECK_SAMPLE:
    CLI
    MOV AL, CS:SAMPLE_REQ
    MOV BYTE PTR CS:SAMPLE_REQ, 0
    STI
    OR  AL, AL
    JZ  DO_DISP

    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0680H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 300
WAIT_A:
    LOOP WAIT_A
    IN  AL, DX
    MOV VALUE, AL
    CALL FORMAT_VOLT

DO_DISP:
    CALL REFRESH_DISPLAY
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
    CLI
    ; 设置 8254：通道 0 改为方式 0，此控制字本身不装入新初值。
    MOV DX, 0646H
    MOV AL, 30H
    OUT DX, AL
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

    ; 子程序：设置定时通道，使主程序按需要的节拍工作。
SET_PIT PROC NEAR
    PUSH AX
    ; 设置 8254：通道 0 设为方式 2，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 34H
    OUT DX, AL
    POP AX
    MOV DX, 0640H
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    ; 读 8259 的请求寄存器，记录定时器初始化后已经挂起的请求。
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL
    RET
SET_PIT ENDP

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    ; 若初始化时已有挂起的定时请求，只清除标志并结束这次中断。
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  REQ_S
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_S
REQ_S:
    MOV BYTE PTR CS:SAMPLE_REQ, 1
EOI_S:
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

SAMPLE_REQ DB 0
SKIP_EDGE  DB 0

    ; 子程序：按显示要求整理当前数值。
FORMAT_VOLT PROC NEAR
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
FORMAT_VOLT ENDP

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
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DIGIT_MASKS  DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES    DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
             DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
DISPLAY_BUF  DB 6 DUP(0)
VALUE        DB 0
LAST_SPD     DB 0FFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
