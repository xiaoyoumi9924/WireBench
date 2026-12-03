; M65  读 ADC0809 的 IN0 样值，以 40H 和 0C0H 分三档点灯。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0646H
    MOV AL, 80H
    OUT DX, AL

; 启动 ADC0809 采样，根据样值与上下两个阈值选中一档。
SAMPLE:
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 0300H
WAIT_ADC:
    LOOP WAIT_ADC
    IN AL, DX
    CMP AL, 40H
    JB LOW_BAND
    CMP AL, 0C0H
    JB MID_BAND
    MOV AL, 04H
    JMP SHOW_BAND
MID_BAND:
    MOV AL, 02H
    JMP SHOW_BAND
LOW_BAND:
    MOV AL, 01H

; 把选出的档位灯码写到 8255 B 口。
SHOW_BAND:
    MOV DX, 0642H
    OUT DX, AL
    JMP SAMPLE

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
