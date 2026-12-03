; C0204EXT  8254 每 0.5 秒触发 ADC0809 采样 16 点存入 SRAM，统计最大、最小和平均值到 0010H..0012H。
; 接线提示：ADJ 接 IN0，18.432 kHz 接 CLK0，OUT0 接 MIR7。

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置中断并启动 8254 2Hz 采样节拍。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV BYTE PTR CS:TICK_FLAG, 0
    MOV SAMPLE_IDX, 0
    MOV SUM_VAL, 0
    MOV MAX_VAL, 00H
    MOV MIN_VAL, 0FFH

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

    ; 设置 8254：通道 0 设为方式 2，初值 9216 产生 0.5 秒节拍。
    MOV DX, 0646H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0640H
    MOV AX, 9216
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL

    MOV AL, OLD_MASK
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。每拍采集一次 ADC 并记录到外扩 SRAM，满 16 点计算统计量。
MAIN_LOOP:
    CLI
    MOV AL, CS:TICK_FLAG
    MOV BYTE PTR CS:TICK_FLAG, 0
    STI
    OR  AL, AL
    JZ  CHECK_ESC

    ; 启动 ADC0809 转换并读取结果。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 2000
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    MOV VALUE, AL

    ; 更新最大、最小与累加和。
    CMP AL, MAX_VAL
    JBE CHK_MIN_S
    MOV MAX_VAL, AL
CHK_MIN_S:
    CMP AL, MIN_VAL
    JAE ADD_SUM_S
    MOV MIN_VAL, AL
ADD_SUM_S:
    XOR AH, AH
    ADD SUM_VAL, AX

    ; 外扩 SRAM 的段地址是 8000H，写入当前采样点。
    MOV AX, 8000H
    MOV ES, AX
    MOV SI, SAMPLE_IDX
    MOV AL, VALUE
    MOV ES:[SI], AL
    INC SAMPLE_IDX
    CMP SAMPLE_IDX, 16
    JB  CHECK_ESC

    ; 写满 16 点：将 Max/Min/Avg 依次存入 8000:0010..0012。
    MOV AL, MAX_VAL
    MOV ES:[10H], AL
    MOV AL, MIN_VAL
    MOV ES:[11H], AL
    MOV AX, SUM_VAL
    SHR AX, 1
    SHR AX, 1
    SHR AX, 1
    SHR AX, 1
    MOV VALUE, AL
    MOV ES:[12H], AL
    JMP QUIT

CHECK_ESC:
    MOV AH, 01H
    INT 16H
    JZ  BACK_MAIN
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  QUIT
BACK_MAIN:
    JMP MAIN_LOOP

QUIT:
    CLI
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

; 大模块：IRQ7 中断处理。仅置节拍标志并快速返回。
HANDLE_IRQ7:
    PUSH AX
    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  MARK_TICK
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP EOI_EXT
MARK_TICK:
    MOV BYTE PTR CS:TICK_FLAG, 1
EOI_EXT:
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

TICK_FLAG DB 0
SKIP_EDGE DB 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
SAMPLE_IDX   DW 0
SUM_VAL      DW 0
MAX_VAL      DB 0
MIN_VAL      DB 0FFH
VALUE        DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
