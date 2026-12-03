;====================================================
; E05B1  实验五基础题：TLC7528依次循环输出4种波形
; 波形顺序：锯齿波 -> 方波 -> 三角波 -> 阶梯波
; 接线：DAC CS->IOY0，示波器接DAC OUT1（单极性0~5V）
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、主循环：依次按配置周期数播放4种波形
NEXT_GROUP:
    MOV BX, 16
    CMP BX, 0
    JE  START_SQUARE
REPEAT_SAW:
    CALL SAWTOOTH
    DEC BX
    JNZ REPEAT_SAW

START_SQUARE:
    MOV BX, 16
    CMP BX, 0
    JE  START_TRIANGLE
REPEAT_SQUARE:
    CALL SQUARE_WAVE
    DEC BX
    JNZ REPEAT_SQUARE

START_TRIANGLE:
    MOV BX, 16
    CMP BX, 0
    JE  START_STAIR
REPEAT_TRIANGLE:
    CALL TRIANGLE_WAVE
    DEC BX
    JNZ REPEAT_TRIANGLE

START_STAIR:
    MOV BX, 16
    CMP BX, 0
    JE  NEXT_GROUP
REPEAT_STAIR:
    CALL STAIRCASE
    DEC BX
    JNZ REPEAT_STAIR
    JMP NEXT_GROUP

    ; 二、锯齿波：AL从00H递增到FFH后回0
SAWTOOTH PROC NEAR
    XOR AL, AL
SAW_SAMPLE:
    CALL OUTPUT_SAMPLE
    INC AL                 ; ★ 改编点：改为反向锯齿波（下降锯齿）只需改为 DEC AL
    JNZ SAW_SAMPLE
SAW_DONE:
    RET
SAWTOOTH ENDP

    ; 三、方波：低电平(00H)与高电平(FFH)交替
SQUARE_WAVE PROC NEAR
    XOR AL, AL             ; ★ 改编点：低电平幅值（00H=0V）
    MOV CX, 128            ; ★ 改编点：改占空比只调两个CX比例（如30%占空比：低180、高76）
SQUARE_LOW:
    CALL OUTPUT_SAMPLE
    LOOP SQUARE_LOW
    MOV AL, 0FFH           ; ★ 改编点：高电平幅值（0FFH=满幅，半幅改80H）
    MOV CX, 128
SQUARE_HIGH:
    CALL OUTPUT_SAMPLE
    LOOP SQUARE_HIGH
SQUARE_DONE:
    RET
SQUARE_WAVE ENDP

    ; 四、三角波：00H->FFH上升，再FFH->00H下降
TRIANGLE_WAVE PROC NEAR
    XOR AL, AL
TRIANGLE_UP:
    CALL OUTPUT_SAMPLE
    INC AL
    CMP AL, 0FFH           ; ★ 改编点：改峰值幅值调0FFH（如半幅改80H）
    JNE TRIANGLE_UP

TRIANGLE_DOWN:
    CALL OUTPUT_SAMPLE
    DEC AL
    JNZ TRIANGLE_DOWN
TRIANGLE_DONE:
    RET
TRIANGLE_WAVE ENDP

    ; 五、阶梯波：按STAIR_COUNT均分0~255，每阶维持STAIR_HOLD个样点
STAIRCASE PROC NEAR
    XOR SI, SI
    MOV DI, 8 - 1
STAIR_NEXT:
    MOV AX, 255
    MUL SI                 ; 计算当前阶高度 = 255 * SI / (STAIR_COUNT - 1)
    DIV DI
    MOV CX, 32
STAIR_REPEAT:
    CALL OUTPUT_SAMPLE
    LOOP STAIR_REPEAT
    INC SI
    CMP SI, 8
    JB  STAIR_NEXT
STAIR_DONE:
    RET
STAIRCASE ENDP

    ; 六、DAC单样点输出与延时保持
OUTPUT_SAMPLE PROC NEAR
    PUSH DX
    PUSH CX
    MOV DX, 0600H
    OUT DX, AL             ; 写入DAC转换输出模拟电压
    MOV CX, 2000
SAMPLE_HOLD:
    LOOP SAMPLE_HOLD
    POP CX
    POP DX
    RET
OUTPUT_SAMPLE ENDP

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
