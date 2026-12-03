; C0607SER  同片 8254 通道 0（1Hz→MIR7）与通道 2（9600 波特率）共存，每秒串口自收发 'A'..'Z' 打印。
; 接线提示：18.432 kHz 接 CLK0，OUT0 接 MIR7，TXD 接 RXD。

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

    MOV BYTE PTR CS:SEC_FLAG, 0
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

    ; 设置 8254：通道 0 设为方式 2，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0640H
    MOV AX, 18432
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    ; 读 8259 的请求寄存器，记录定时器初始化后已经挂起的请求。
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL

    MOV AL, OLD_MASK
    ; 以旧掩码为基准，放通 IRQ7，保留系统原有中断位。
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询串口收发状态，按就绪情况处理数据。
MAIN_LOOP:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    CLI
    MOV AL, CS:SEC_FLAG
    MOV BYTE PTR CS:SEC_FLAG, 0
    STI
    OR  AL, AL
    JZ  CHECK_RX
    MOV AL, CUR_CHAR
    MOV DX, 0600H
    OUT DX, AL
    INC CUR_CHAR
    CMP CUR_CHAR, 'Z' + 1
    JB  CHECK_RX
    MOV CUR_CHAR, 'A'

CHECK_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  CHECK_ESC
    MOV DX, 0600H
    IN  AL, DX
    MOV AH, 01H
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
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    ; 若初始化时已有挂起的定时请求，只清除标志并结束这次中断。
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  DO_TICK
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_7
DO_TICK:
    MOV BYTE PTR CS:SEC_FLAG, 1

; 给主 8259 发送 EOI（67H），随后恢复现场并用 IRET 返回。
EOI_7:
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

SEC_FLAG  DB 0
SKIP_EDGE DB 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
CUR_CHAR     DB 'A'
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
