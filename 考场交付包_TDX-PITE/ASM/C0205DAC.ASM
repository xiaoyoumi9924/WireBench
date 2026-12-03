; C0205DAC  在外部 SRAM 8000:0000..00FF 生成 256 点三角波表，再循环读取驱动 TLC7528 DAC。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX

    XOR SI, SI
    XOR AL, AL
    MOV CX, 128
FILL_UP:
    MOV ES:[SI], AL
    INC SI
    ADD AL, 2
    LOOP FILL_UP

    MOV AL, 0FFH
    MOV CX, 128
FILL_DOWN:
    MOV ES:[SI], AL
    INC SI
    SUB AL, 2
    LOOP FILL_DOWN

PLAY_LOOP:
    XOR SI, SI
    MOV CX, 256
PLAY_SAMPLE:
    MOV AL, ES:[SI]
    MOV DX, 0600H
    OUT DX, AL
    PUSH CX
    MOV CX, 1500
HOLD_PT:
    LOOP HOLD_PT
    POP CX
    INC SI
    LOOP PLAY_SAMPLE
    JMP PLAY_LOOP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
