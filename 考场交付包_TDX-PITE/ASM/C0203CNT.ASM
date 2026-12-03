; C0203CNT  每按一次 KK1+（MIR7）将序号 01H..10H 存入外部 SRAM 8000:0000..000F（满 16 次退出）。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV WORD PTR CS:PENDING, 0
    MOV WRITE_IDX, 0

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
    CLI
    CMP WORD PTR CS:PENDING, 0
    JE  NO_PULSE
    DEC WORD PTR CS:PENDING
    STI

    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX
    MOV SI, WRITE_IDX
    MOV AX, SI
    INC AL
    MOV ES:[SI], AL
    INC WRITE_IDX
    MOV AH, 01H
    MOV AL, '*'
    INT 10H
    CMP WRITE_IDX, 16
    JAE QUIT
    JMP CHECK_ESC

NO_PULSE:
    STI

; 检查是否按下 Esc，决定继续运行还是退出。
CHECK_ESC:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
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

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    INC WORD PTR CS:PENDING
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

PENDING DW 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
WRITE_IDX    DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
