; M74  在外扩 SRAM 中将 8000:0000..000F 的 16 个字节顺序搬移到 8000:0020..002F。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。预填源区 10H..1FH，再通过 SI/DI 双指针搬移到 0020H 起。
START:
    MOV AX, 8000H
    MOV ES, AX

    XOR SI, SI
    MOV AL, 10H
    MOV CX, 16
PREP_SRC:
    MOV ES:[SI], AL
    INC AL
    INC SI
    LOOP PREP_SRC

    XOR SI, SI
    MOV DI, 0020H
    MOV CX, 16
COPY_BLK:
    MOV AL, ES:[SI]
    MOV ES:[DI], AL
    INC SI
    INC DI
    LOOP COPY_BLK

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
