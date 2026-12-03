; E04O3  ADC0809 每次完成转换时，EOC 上升沿触发主 8259 的 IRQ7。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 初始化 8255：向控制口写入 99H，方式 0，A 和 C 口输入、B 口输出。
    MOV DX, 0646H
    MOV AL, 99H
    OUT DX, AL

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
    NOP

SAMPLE:
    MOV BYTE PTR BUSY_CONVERSION, 1

    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL

; 大模块：主循环。查询键盘处理退出，硬件中断在后台响应。
MAIN_LOOP:
    CMP BYTE PTR BUSY_CONVERSION, 0
    JE  SAMPLE

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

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
    PUSH DX
    PUSH DS
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    CMP BYTE PTR BUSY_CONVERSION, 0
    JE  ADC_EOI

    MOV DX, 0600H
    IN  AL, DX
    MOV VALUE, AL

    MOV DX, 0642H
    OUT DX, AL

    MOV BYTE PTR BUSY_CONVERSION, 0

ADC_EOI:
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP DS
    POP DX
    POP AX
    IRET

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
VALUE DB 0

BUSY_CONVERSION DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
